# 一站式聊天记录管理器

SillyTavern 原生前端扩展，提供聊天搜索、楼层跳转、收藏、TXT 导出和聊天回顾。

## 安装

将此目录作为扩展目录安装。确保目录内直接包含 `manifest.json`、`index.js`、`data.mjs`、`recap.mjs`、`style.css`。

默认 Windows 单用户安装的扩展目录为 `SillyTavern/data/default-user/extensions/chat-archive-manager`。也可以将目录放进 `SillyTavern/public/scripts/extensions/third-party/chat-archive-manager` 以供所有用户安装。刷新酒馆后，在扩展菜单中打开「聊天记录管理器」。

如果将此目录单独发布为 GitHub 仓库，仓库根目录应直接包含 `manifest.json`。之后可通过酒馆扩展面板的「安装扩展」输入仓库地址安装。

## 使用

- **当前聊天搜索**：输入关键词或楼层编号（例如 `#128`）。搜索读取完整消息数组，包括隐藏楼层和未加载的历史楼层。
- **全局搜索**：从搜索范围中选择全局，查找当前账号的角色聊天与群聊存档。大型档案的扫描需要一定时间，关闭或切换面板可停止扫描。
- **楼层收藏**：打开消息的「···」菜单，点击 👑。再次点击取消。收藏面板按角色卡组织，可以回到原始聊天及楼层。已删除或无法可靠匹配的楼层会显示定位错误。
- **TXT 导出**：可选楼层范围、隐藏楼层、姓名、编号和时间。过滤标签会移除匹配的标签及其中内容，例如输入 `thinking, status`。
- **聊天回顾**：查看统计总览、角色排行榜和可逐页浏览的回顾卡片。点击「保存分享图」下载当前回顾页面的 PNG。

## 数据

- 聊天档案通过当前 SillyTavern 服务器读取。
- 收藏在当前账号的扩展设置中保存角色标识、聊天标识、消息定位信息和至多 500 字的预览。
- 字数以去除空白后的 Unicode 字符数量计算；相伴天数使用最早有有效时间戳的消息日期至当前日期（包含首日）。
- 统计包含隐藏楼层和用户消息。连续聊天天数使用实际有消息的自然日，聊天时段使用浏览器本地时区。
- 该扩展不依赖第三方统计服务或模型 API。

## 兼容性与验证

根据当前 SillyTavern release 分支的公开前端接口和聊天 API 实现，已通过 JavaScript 语法检查、核心数据逻辑测试、模拟 SillyTavern 接口的交互测试。需要在实际酒馆实例中验证不同主题及版本的兼容性。

[SillyTavern 官方扩展开发文档](https://docs.sillytavern.app/for-contributors/writing-extensions/)
