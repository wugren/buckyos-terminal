# BuckyOS Terminal

## 本地开发与打包

在 Windows 下安装 Node.js 22.12+（含 npm）、支持 Rust 2024 的稳定版 Rust 和相应的编译工具链。在项目根目录执行下列命令。首次构建需要下载依赖。

| 用途 | 命令 | 结果 |
| --- | --- | --- |
| 开发启动 | `.\debug.bat` | 构建页面和 Rust Debug 版，在前台启动服务，按 Ctrl+C 退出 |
| 正式打包 | `.\build.bat` | 生成 `dist/buckyos-terminal.exe` 和 `dist/static/` |
| 启动发布版 | `.\dist\buckyos-terminal.exe` | 从程序所在目录读取 `static/`，不依赖 Node.js 或前端开发服务器 |

启动后访问 [工作台](http://127.0.0.1:8080/)。服务仅监听本机，Debug 与 Release 使用同一端口。页面顶部的状态来自 `GET /api/health`，正常时返回 `{"status":"ok"}`，可点击刷新。主机、终端、SFTP 和 AI 区域目前展示示例或未接入状态。

根目录两个批处理分别调用 [debug.ps1](../../src/scripts/debug.ps1) 和 [build.ps1](../../src/scripts/build.ps1)，共享构建流程。脚本按锁文件安装依赖并编译，失败时返回非零退出码。在其他批处理里用 `call build.bat` 调用。Debug 默认输出到 `src/server/target/debug/`。构建会替换输出目录里的 `static/`，请将自定义文件放在前端源码中。发布时一起复制程序和同级 `static/`。

### 分别构建

- [前端](../../src/frontend/) 使用 React、TypeScript 和 Vite。在 `src/frontend/` 执行 `npm ci` 后执行 `npm run build`，产物位于 `src/frontend/dist/`。如需热更新，保持 Debug 服务运行，在另一个终端执行 `npm run dev` 并打开 Vite 输出的地址。`/api` 请求代理到本机 Rust 服务。
- [服务端](../../src/server/) 使用 Rust 和 sfo-http 的 `HyperHttpServer`。在 `src/server/` 执行 `cargo build --locked`。单独运行 Cargo 只编译服务端。首次启动需通过根目录脚本准备页面。HTTP 接口位于 [api](../../src/server/src/api/mod.rs)，[静态文件处理](../../src/server/src/static_files.rs) 负责首页和 `/assets/`。

## 原型需求划分

下表描述后续接入真实功能时的职责。当前工程只实现工作台骨架、健康检查和静态资源服务。

| 功能 | React 前端 | Rust 服务端 |
| --- | --- | --- |
| 主机与分组 | 主机列表、搜索、分组拖放、配置表单 | 管理主机配置和凭据，校验连接参数 |
| SSH 终端 | 会话标签、终端渲染、键盘输入与窗口尺寸 | 建立和关闭 SSH 连接，按会话转发输入、输出与尺寸变更 |
| SFTP | 目录浏览、文件选择、上传下载进度 | 绑定目标会话，执行目录和文件操作，传输文件 |
| AI 助手 | 会话内任务、对话、命令提案编辑、确认和取消 | 调用模型，核对目标会话与最终命令风险，防止重复执行或转发到其他会话 |
| 主题和布局 | 主题偏好、面板尺寸及折叠状态 | 无 |

## 离线交互原型

用浏览器直接打开 [index.html](../原型/index.html)，无需构建或启动后端。

| 文件 | 职责 |
| --- | --- |
| [index.html](../原型/index.html) | 设备与 SFTP 侧栏、会话标签、终端和 AI 面板的 DOM 入口 |
| [app.js](../原型/app.js) | 处理键盘、鼠标和文件选择事件，维护会话与提案，模拟命令输出、AI 回复和文件传输 |
| [styles.css](../原型/styles.css) | 面板布局、主题、响应式样式和交互状态 |

SSH、SFTP 和 AI 由浏览器本地模拟。会话与提案保存在页面内存中，主题偏好通过 `localStorage` 的 `termpilot.theme` 保存。文件选择和下载会调用浏览器文件接口。

## 验证入口

在项目根目录执行。Harness 脚本使用 Python 3，任务基线需要以本目录为根的 Git 工作树。测试快捷脚本使用 uv，原型语法检查使用 Node.js。

| 用途 | 命令 |
| --- | --- |
| Harness 结构检查 | `python harness/scripts/harness-check.py --profile scaffold` |
| 查看原型匹配的规则 | `python harness/scripts/context.py --workflow-tier standard --stage proposal --module buckyos-terminal --changed-path docs/原型/app.js` |
| Windows 维护检查 | `.\test-run.bat buckyos-terminal all` |
| Unix 维护检查 | `./test-run.sh buckyos-terminal all` |

当前维护检查只执行 `node --check docs/原型/app.js`，不启动浏览器。交互验证见[原型规则](../../harness/custom-rules/prototype.md)。
