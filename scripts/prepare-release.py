#!/usr/bin/env python3
"""Stage a verified public GitHub Release as the website's active Sparkle feed."""
import argparse
import base64
import hashlib
import fcntl
import os
import re
import shutil
import sys
import tempfile
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FEED = ROOT / "public/updates/appcast.xml"
RELEASES = "https://github.com/sinofolks/ladelo-website/releases/download"
SPARKLE = "{http://www.andymatuschak.org/xml-namespaces/sparkle}"
LEGACY = ROOT / "public/downloads/Ladelo-0.1.0.dmg"
LEGACY_SHA = "8c675d069f50c67728199b32d5ee9dd4ca4988fadc8ac28e52fbfc1ba4384ccc"


def digest(stream):
    checksum = hashlib.sha256()
    for block in iter(lambda: stream.read(1024 * 1024), b""):
        checksum.update(block)
    return checksum.hexdigest()


def release_item(xml):
    item = ET.fromstring(xml).find("./channel/item")
    enclosure = item.find("enclosure") if item is not None else None
    if enclosure is None:
        raise ValueError("Appcast has no release enclosure")
    version = item.findtext(SPARKLE + "shortVersionString") or enclosure.get(SPARKLE + "shortVersionString", "")
    if not re.fullmatch(r"[0-9]+(?:\.[0-9]+){1,2}", version):
        raise ValueError("Expected a numeric Ladelo release version")
    url = enclosure.get("url")
    if url != f"{RELEASES}/v{version}/Ladelo-{version}.dmg":
        raise ValueError(f"Expected a versioned Ladelo DMG from the website repository for {version}")
    if len(base64.b64decode(enclosure.get(SPARKLE + "edSignature", ""), validate=True)) != 64:
        raise ValueError("Appcast has no valid-size Sparkle EdDSA signature")
    return version, url, int(enclosure.get("length", "0"))


def restore_download(path, checksum):
    request = urllib.request.Request(
        f"https://ladelo.app/downloads/{path.name}", headers={"User-Agent": "Ladelo-site-build/1.0"}
    )
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as output:
        staged = Path(output.name)
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                shutil.copyfileobj(response, output)
            output.seek(0)
            if digest(output) != checksum:
                raise ValueError(f"Public installer differs from the pinned checksum: {path.name}")
            staged.chmod(0o644)
            staged.replace(path)
        finally:
            staged.unlink(missing_ok=True)


def verify_downloads():
    sums = {}
    for line in (LEGACY.parent / "SHA256SUMS").read_text().splitlines():
        checksum, name = line.split()
        if not re.fullmatch(r"[0-9a-f]{64}", checksum):
            raise ValueError("Invalid digest in website SHA256SUMS")
        if not re.fullmatch(r"Ladelo-[0-9]+(?:\.[0-9]+){1,2}\.dmg", name) or name in sums:
            raise ValueError("Invalid or repeated filename in website SHA256SUMS")
        path = LEGACY.parent / name
        if not path.exists():
            restore_download(path, checksum)
        else:
            with path.open("rb") as stream:
                if digest(stream) != checksum:
                    raise ValueError(f"Website installer differs from its checksum: {name}")
        sums[name] = checksum
    if sums.get(LEGACY.name) != LEGACY_SHA:
        raise ValueError("Website is missing the original Ladelo 0.1.0 DMG or checksum")
    return sums


def write_atomically(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as output:
        staged = Path(output.name)
        try:
            output.write(data)
            output.flush()
            staged.chmod(0o644)
            staged.replace(path)
        finally:
            staged.unlink(missing_ok=True)


def stage_website(artifact, local_hash, xml):
    # Publish the file and its checksum before selecting the new release in the feed.
    directory = os.open(LEGACY.parent, os.O_RDONLY)
    try:
        fcntl.flock(directory, fcntl.LOCK_EX)
        sums = verify_downloads()
        target = LEGACY.parent / artifact.name
        if target.exists():
            with target.open("rb") as mirror:
                if digest(mirror) != local_hash:
                    raise ValueError(f"Refusing to replace an existing versioned website installer: {target}")
        else:
            data = artifact.read_bytes()
            if hashlib.sha256(data).hexdigest() != local_hash:
                raise ValueError("Release DMG changed after verification")
            write_atomically(target, data)
        sums[target.name] = local_hash
        write_atomically(LEGACY.parent / "SHA256SUMS", "".join(
            f"{checksum}  {name}\n" for name, checksum in sums.items()
        ).encode("ascii"))
        FEED.parent.mkdir(parents=True, exist_ok=True)
        write_atomically(FEED, xml)
    finally:
        os.close(directory)


def prepare(version, distribution):
    xml = (distribution / "appcast.xml").read_bytes()
    latest, url, length = release_item(xml)
    if latest != version:
        raise ValueError(f"Appcast lists {latest}, expected {version}")
    artifact = distribution / f"Ladelo-{version}.dmg"
    if length <= 0 or length != artifact.stat().st_size:
        raise ValueError("Appcast size differs from local notarized DMG")
    checksums = (distribution / "SHA256SUMS").read_bytes()
    with artifact.open("rb") as local:
        local_hash = digest(local)
    if not any(line.split() == [local_hash, artifact.name] for line in checksums.decode().splitlines()):
        raise ValueError("Local release checksum does not match its DMG")
    for name, expected in [("appcast.xml", xml), ("SHA256SUMS", checksums)]:
        with urllib.request.urlopen(f"{RELEASES}/v{version}/{name}", timeout=30) as response:
            if response.read(len(expected) + 1) != expected:
                raise ValueError(f"Public {name} differs from the locally prepared release")
    with urllib.request.urlopen(url, timeout=120) as remote:
        if local_hash != digest(remote):
            raise ValueError("Public DMG differs from the locally prepared release")
    stage_website(artifact, local_hash, xml)
    print(f"Staged {version} for https://ladelo.app/updates/appcast.xml")


def main():
    if sys.argv[1:] == ["--download-url"]:
        version, _, length = release_item(FEED.read_bytes())
        name = f"Ladelo-{version}.dmg"
        if name not in verify_downloads() or (LEGACY.parent / name).stat().st_size != length:
            raise ValueError(f"Missing signed release mirror: {name}")
        print(f"https://ladelo.app/downloads/{name}")
        return
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", help="e.g. 0.1.1")
    parser.add_argument("distribution", type=Path, help="local signed release output directory")
    args = parser.parse_args()
    prepare(args.version, args.distribution)


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as error:
        if error.code == 404:
            sys.exit("Release asset is not public (HTTP 404). Publish the release and its assets before preparing the site.")
        sys.exit(str(error))
    except (OSError, ValueError, ET.ParseError) as error:
        sys.exit(str(error))
