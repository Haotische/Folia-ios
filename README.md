# Folia IPA 打包脚手架（folia-ios-shell）

把 Folia 网页版打包成未签名 `.ipa` 的 Capacitor 外壳工程。本目录是 2026-12-08 搭的脚手架：**还没有真正产出过 IPA**，第一次跑 GitHub Actions 时大概率要按报错微调一两处（见文末「未验证项」）。

## 调研结论：sonnet 是怎么打包的

原作者的 `chthollyphile/folia-sonnet` 是基于 folia-major **0.6.7** 的 **Android-only** 实验打包，关键事实：

- 容器是 **Capacitor 8.4.2**（`@capacitor/core` / `cli` / `android` 均钉 8.4.2，另有 `@capacitor/browser` 8.0.4、`splash-screen` 8.0.2、`status-bar` 8.0.3）。**没有 `@capacitor/ios`，没有 `ios/` 目录**——iOS 工程需要我们自己用 `cap add ios` 生成。
- `capacitor.config.ts`：`appId: 'top.izuna.foliamajor'`，`appName: 'Folia'`，`webDir: 'dist'`，深色背景 `#09090b`，配 SplashScreen / StatusBar 插件。本脚手架沿用同一 appId/appName。
- 它的 `.github/workflows/` 里**没有任何移动端构建**（只有 Electron 发版、Docker、单测），所以 IPA 的 workflow 是本脚手架新写的，没有现成可抄的。
- sonnet 的 `vite.config.ts` 有一个专用构建开关：环境变量 `FOLIA_BUILD_TARGET=capacitor` 时把 `base` 改成相对路径 `'./'` 并**关掉 PWA 插件**（不注册 Service Worker）。构建命令是先 `npm run build:capacitor`（即带这个开关的 vite build），再 `cap sync android`。
- ⚠️ **folia-major 0.8.2（我们部署用的版本）没有这个开关**：没有 `build:capacitor` 脚本、没有 Capacitor 依赖、`vite.config.ts` 里也没有 `FOLIA_BUILD_TARGET` 分支。所以从 major 直接 `vite build` 出来的 dist 是绝对路径资源 + 带 Service Worker，不能原样塞进 App。本脚手架先用 `scripts/prepare-dist.mjs` 做后处理兜底（改相对路径、删 SW 文件）；**正解是把 sonnet 那几行 vite 配置移植进 folia-major**，改动很小，建议后续在 major 里补上，补上后这个后处理脚本就可以退休。

## 本目录里有什么

| 文件 | 作用 |
|---|---|
| `package.json` | 外壳依赖，Capacitor 版本与 sonnet 对齐钉死（core/cli/ios 8.4.2 等） |
| `capacitor.config.ts` | iOS 外壳配置：appId 沿用 `top.izuna.foliamajor`，webDir = `dist`，WebView 以 `https://localhost` 提供本地页面 |
| `scripts/prepare-dist.mjs` | 把 folia-major 构建出的 dist 拷进外壳 `dist/` 并做上述兜底修补（已在本地用假 dist 实测跑通） |
| `.github/workflows/build-ipa.yml` | macOS runner 上的完整构建流水线（见下） |
| `.gitignore` | `ios/`、`dist/` 等生成物不入库，iOS 工程每次在 CI 里现生成 |

## 产出 IPA 的完整流程（workflow 做的事）

1. 拉取本仓库 + 拉取 `Haotische/folia-major`（main 分支，即带全部最新改进的源码）。
2. 在 folia-major 里 `npm ci` 后构建 web：注入**绝对地址**的环境变量再 `vite build`。这点和 PWA 部署不同——App 里页面源是 `https://localhost`，相对路径 `/api/qq` 达不到后端，必须写死已部署的 Worker 地址：
   - `VITE_QQ_API_BASE=https://folia-major.haotische.workers.dev/api/qq`
3. `prepare-dist.mjs` 把 dist 拷进外壳并修补。
4. 外壳 `npm ci` → `npx cap add ios` 现生成 iOS 工程 → 用 folia-major 的 `build/icon.png` 生成 iOS 图标（失败不中断）→ `npx cap sync ios`。
5. `xcodebuild` 以 `CODE_SIGNING_ALLOWED=NO` 无签名构建 Release（generic iOS 设备目标）。
6. 把 `.app` 装进 `Payload/` 打成 `Folia-unsigned.ipa`，作为 Actions artifact 上传，下载下来即可拿去 SideStore 安装。

## 还差哪几步才能真正产出 IPA

**需要用户做的（我方做不了）：**

1. **新建一个 GitHub 仓库**（建议名 `folia-ios`，归属账号 Haotische），把本目录内容放进去。必须新建：GitHub Actions 的 macOS runner 只能在某个仓库里跑；也不建议塞进 folia-major 仓库，会污染那个 fork、增加以后同步上游的冲突。仓库设为**公开**的话 macOS 构建分钟免费；私有仓库的 macOS 分钟按 10 倍计费、免费额度很快用完。
2. **给新仓库配一个 Secret `FOLIA_MAJOR_TOKEN`**：workflow 要跨仓库拉取 `Haotische/folia-major` 源码，默认的 `GITHUB_TOKEN` 只能读本仓库。用细粒度 PAT（只给 folia-major 的 Contents 只读权限）即可。PAT 在用户自己的 GitHub 设置里生成、直接填进新仓库的 Secrets，**不要发到聊天里**。
3. 在新仓库的 Actions 页手动触发一次 `Build unsigned IPA`，把第一次的报错发回来，我方按报错修 workflow。

**我方能做、但还没做的（后续步骤）：**

4. **QQ 登录的跨域问题（重要，大概率是真坑）**：App 里页面源是 `https://localhost`，向 `folia-major.haotische.workers.dev/api/qq` 发请求属于跨域。已核查 major 的 Worker：只有 `lyric-proxy` 路由带 CORS 头，**`/api/qq` 和 AI 生成主题的路由都没有 CORS 头**，WKWebView 很可能直接拦掉。需要在 major 的 Worker 给这些路由补 `Access-Control-Allow-Origin` 等响应头（小改动，在 major 仓库里做，不在本脚手架范围）。没补之前，IPA 可能能装、能开，但 QQ 登录/AI 主题用不了。
5. 把 sonnet 的 `FOLIA_BUILD_TARGET=capacitor` 构建开关移植进 folia-major 的 `vite.config.ts`（见上文），替代 prepare-dist 的后处理兜底。

## 前面的改进如何同步进 IPA

「AI 自动选歌词样式」和「网页版设置里接 AI」都是 folia-major **源码层面**的改进。IPA 不是另一套代码：workflow 每次都从 `Haotische/folia-major` 的 main 分支现构建 web dist 再打包，所以**只要改进推上了 folia-major 的 main，下一次构建出的 IPA 自动自带**，不需要单独同步。想固定某个版本时，手动触发 workflow 时把输入 `folia_major_ref` 填成对应分支/标签/SHA 即可。

## SideStore 安装与 7 天刷新

- IPA 是**未签名**的，不能直接装。SideStore 会在安装时用你的免费 Apple ID 现场签名。
- 安装：iPhone 上装好 SideStore（它本身的首次安装需要按其官方指引走一次，通常要用到电脑上的 AltServer/AltStore 或其推荐方式）→ 在 SideStore 里导入下载好的 `Folia-unsigned.ipa` → 用 Apple ID 登录签名安装。免费 Apple ID 同时最多签 3 个自签 App。
- **7 天过期**：免费签名的证书有效期 7 天，到期 App 打不开。SideStore 支持**后台自动刷新**：保持 SideStore 的 VPN/Wi-Fi 刷新条件满足（同一局域网、按其要求开启相应设置）时它会在到期前自动续签，一般无感；若自动刷新失败，打开 SideStore 手动点一次 Refresh 即可，**不用重新下载 IPA、不用重装**，数据也在。
- 付费开发者账号（$99/年）能把有效期拉到 1 年，但要求账号持有人年满 18 岁，目前用不了，先用 SideStore 方案。

## 未验证项（明确标注）

- 本地是 Linux，**没有 Xcode，整个 workflow 没有真跑过**：`cap add ios` 在 CI 上的生成结果、`capacitor-assets` 图标生成、xcodebuild 无签名构建与 IPA 打包这几步都只做了配置层面的核对（package.json 与 workflow YAML 已通过语法解析验证；prepare-dist 脚本已用假 dist 实测）。第一次 Actions 运行就是验证，报错发回后迭代。
- QQ 登录/AI 接口的跨域拦截是基于 Worker 响应头的静态核查结论，未在真机 WebView 里实测；即使补了 CORS，QQ 扫码登录在 App WebView 内的完整链路（Cookie、跳转）仍需真机验证。
- 后台/锁屏连续播放、锁屏控制等原生能力 Capacitor 默认不保证，sonnet 的 Android 版同样明确不承诺，iOS 版同理待真机验证。
