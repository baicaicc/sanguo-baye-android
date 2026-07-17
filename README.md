# 三国霸业 Android 私人怀旧版

步步高电子词典《三国霸业》的离线 Android 包装。游戏使用开源 C/WebAssembly 移植引擎，在本地系统 WebView 中运行；没有广告、账号、支付、统计或联网权限。

## 构建

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
./gradlew testDebugUnitTest assembleDebug assembleRelease
```

未配置 `keystore.properties` 时，release 变体使用 Android 调试签名，仍可直接侧载。正式交付构建使用未提交到仓库的本地签名文件。

## 来源与许可证

- 上游项目：`https://gitee.com/bgwp/baye-fmj-app`
- 固定提交：`ca3eef74d46778e91befce19d0bf41625696ff83`
- C/WebAssembly 引擎：MIT，见 `licenses/MIT-baye-engine.txt`
- H5 前端及本项目修改：GPL-2.0，见 `LICENSE`

游戏原作版权归原厂商。本项目只用于个人学习与怀旧，不用于商业发行。
