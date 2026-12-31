# Ladelo Website

Ladelo 的官网。Vite + three.js，没有框架。

```bash
npm ci
npm run dev      # http://localhost:5173
npm run build    # 输出到 dist/，静态文件，任何静态托管都能放
```

## 结构

| 文件 | 内容 |
|---|---|
| `index.html` | 首页：首屏 3D 演示、怎么用、为什么、休息眼睛、功能、价格、FAQ |
| `terms.html` / `privacy.html` / `refund.html` | Paddle 审核要求的三份政策页 |
| `src/hero.js` | 首屏：菜单栏被消防员整理，点消防帽放下云梯，点 App 放回菜单栏 |
| `src/wash.js` | 休息眼睛演示，按 App 的 `BreakShow.swift` 走：冲水 7.5 秒、毛玻璃、玻璃上挂水珠、20 秒卡片、刮水器一行行刮干净 |
| `src/model.js` | 加载真实消防员模型 `public/models/firefighter.glb`，把各段动作对到场景用的姿势上 |
| `src/firefighter.js` | 用代码拼的备用消防员（模型加载失败时用）、消防帽、水枪 |
| `src/appwater.js` | 照搬 App 的水（`Sources/LadderbarStage/Water.swift`）：同样的粒子模拟、半分辨率密度图 + metaball 着色、水雾、玻璃上的水珠 |
| `src/icons.js` | 虚构的菜单栏 App 图标（单色版 + 彩色梯子版） |

消防员用的是 App 同一个模型：`public/models/firefighter.glb` 来自 Perch 仓库的 `art/firefighter.glb`，贴图从 4096 缩到 1024（3.5 MB → 1.4 MB）。它放在网站上谁都能直接下载，App 里的加密对这份没有作用。模型加载失败时自动换回代码拼的版本。

换模型后重新生成：用 Python 把 glb 里的贴图取出来，`sips -Z 1024` 缩小后写回（见提交记录），或者用 gltf-transform 的 `resize`。

## 购买与下载配置

在本地 `.env.sandbox.local` 中设置 `VITE_PADDLE_CHECKOUT_URL` 为 Paddle 沙箱提供的托管结账链接，然后用 `npm run dev -- --mode sandbox` 打开测试站点。`npm run build -- --mode sandbox` 输出到 `dist-sandbox/`。

正式网站运行 `npm run build`，上传 `dist/`。在不入库的 `.env.production.local` 中设置：

- `VITE_PADDLE_CLIENT_TOKEN` 和 `VITE_PADDLE_PRICE_ID`：Paddle Live 的公开 client-side token 和 Ladelo 一次性价格 ID。该价格 ID 也须登记在正式授权服务的商品白名单中。在 Paddle 批准官网域名后，将包含 Paddle.js 的首页设为默认付款链接。
- 已获 Paddle 托管结账权限时，也可以只设置 `VITE_PADDLE_CHECKOUT_URL`，填写从正式后台复制的 `pay.paddle.io` 完整公开商品结账链接。
- `VITE_DOWNLOAD_URL`：沙箱或尚无公开更新清单时使用的安装包 HTTPS 地址。有清单时，正式官网使用清单首项的 GitHub Releases 安装包直链。
- 正式站点使用 `VITE_CHECKOUT_ENABLED=true` 开放购买。如需暂停销售，可设为 `false` 并重新构建部署，试用下载仍可用。

`public/downloads/SHA256SUMS` 随源码保存各版本的 SHA-256。安装包由 GitHub Releases 和官网托管，本地副本存放在 `public/downloads/`。发布前验证构建产物保留了安装包及校验文件。

两种购买配置只选一种。没有购买配置时仍显示原先的即将开放提示。下载链接未配置时仍保留原来的页内入口。所有这些变量都会公开给浏览器，严禁填入 API 密钥或 webhook secret。

## 用官网仓库的 GitHub Releases 分发 macOS 更新

正式安装包保存在 [sinofolks/ladelo-website 的 Releases](https://github.com/sinofolks/ladelo-website/releases)。App 固定读取 `https://ladelo.app/updates/appcast.xml`。官网的三个下载入口与 Sparkle 共用清单首项的 GitHub Releases 安装包直链；构建时从清单读取版本，无需手动更新按钮。每个 Release 的标签和文件名都带版本号。已有的官网镜像 `https://ladelo.app/downloads/Ladelo-<版本>.dmg` 继续保留，以兼容已分享的下载链接。

1. 先用主应用仓库的发行工具生成公证 DMG、签名的更新清单和校验和。在本站点仓库以 `v<版本>` 为标签发布正式 GitHub Release，上传 `Ladelo-<版本>.dmg`、`appcast.xml` 和 `SHA256SUMS`。保留旧标签和资产。
2. 在本站点工作目录执行下面的命令。将示例版本及路径换成实际值。准备脚本用 Python 3 匿名下载 GitHub 上的 XML、校验文件和 DMG，核对两份文本的原文与安装包的 SHA-256，然后将同一 DMG 放到官网下载目录，并向其 SHA256SUMS 追加校验行，最后用发行包所带的原始 XML 更新 `public/updates/appcast.xml`。公开结账的开关独立于下载。

   ```bash
   npm run prepare:release -- 0.1.2 /path/to/release/distribution
   VITE_CHECKOUT_ENABLED=true npm run build
   ```

3. 上传 `dist/` 到现有 Cloudflare Worker `ladelo-website`。提交网站源码时一并保存 `public/updates/appcast.xml` 和 `public/downloads/SHA256SUMS`，后续普通构建会沿用已验收的版本。部署后从官网核对 feed 的原文和下载入口，并用旧客户端检查更新。0.1.0 没有更新器，用户从官网手动安装一次。

全新检出首次运行 `npm run dev` 或 `npm run build` 时，会从 `https://ladelo.app/downloads/` 下载清单列出的缺失安装包，核对 SHA-256 后保存到本地。已有安装包通过校验后可离线构建。准备新版本时，尚未上线的安装包来自指定的本机 `distribution` 目录，并与 GitHub Release 核对。

## 上线前核对

- 核对页面承诺和发行版一致：3 台 Mac、1.x 免费更新、14 天试用、30 天退款。官网最低支持范围为 macOS 26+；现有 0.1.3 安装包的最低安装版本仍为 14.0，官网声明不改变安装包或签名更新源的安装限制。
- 核对隐私政策里对激活、购买与发信的数据说明。

## 官网语言

官网提供 English、简体中文、繁體中文、日本語、한국어、Français 和 Español。首次访问按浏览器 `navigator.languages` 的顺序选择支持的语言，无匹配则显示英语。中文先按 Hans/Hant 脚本匹配，再按地区匹配（TW/HK/MO 为繁体）。手动选择保存在本机 `localStorage` 的 `ladelo.language`；「跟随浏览器」恢复自动匹配。存储不可用时仍可在当前页面切换。

语言入口在四个页面共用的 `src/site.js` 中，文案在 `src/locales/*.json`；`src/locale-core.js` 负责匹配和偏好验证。切换不会刷新页面或改变 URL，因此路径、锚点和 Paddle `_ptxn` 参数会保留。新增文案需同步七份字典，保留内联标签、链接与插值占位符。政策页只加载语言模块，不加载 Three.js 或购买脚本。Paddle 的繁体中文 locale 使用 `zh-TW`。

运行 `npm test` 检查匹配规则、存储异常、字典完整性与标记/链接一致性，再运行 `npm run build`。发布前检查七语言、手机菜单、键盘操作、跨页偏好、购买和 GitHub 下载入口。
