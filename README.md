# 三国霸业 Android 高清重制版

步步高电子词典《三国霸业》的离线 Android 高清重制版。3.0 固定为沉浸式横屏，以现代高清画布重新绘制天下地图、城池和完整战场，保留原作的剧本、人物、规则和存档格式。

- 横屏全屏显示，支持左右两个横屏方向
- 按真实城市、势力、资源数据绘制高清天下地图与城池详情
- 按真实地形、单位、兵力和状态绘制高清战斗地图
- 现代化人物、物品、数值、对白、系统和战斗操作界面
- 本机存档备份，可覆盖安装 1.0.0
- 无广告、账号、支付、统计或联网权限

游戏使用开源 C/WebAssembly 移植引擎，在本地系统 WebView 中运行。

## 构建

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
./gradlew testDebugUnitTest assembleDebug assembleRelease
```

重建带现代界面桥的 WebAssembly 引擎：

```bash
# 先激活 Emscripten 4.0.12 环境
./scripts/rebuild-engine.sh
```

未配置 `keystore.properties` 时，release 变体使用 Android 调试签名，仍可直接侧载。正式交付构建使用未提交到仓库的本地签名文件。

## 来源与许可证

- 上游项目：`https://gitee.com/bgwp/baye-fmj-app`
- 固定提交：`ca3eef74d46778e91befce19d0bf41625696ff83`
- C/WebAssembly 引擎：MIT，见 `licenses/MIT-baye-engine.txt`
- H5 前端及本项目修改：GPL-2.0，见 `LICENSE`

游戏原作版权归原厂商。本项目只用于个人学习与怀旧，不用于商业发行。
