---
title: Game streaming and a pet cam
title_zh: 游戏串流和宠物监控
description: Playing the laptop's games on the TV with Apollo and Moonlight, and a pet cam made from an old Android phone, WebRTC and a small Python server.
description_zh: 用 Apollo 和 Moonlight 在电视上玩笔记本里的游戏，以及用一台旧安卓手机、WebRTC 和一个小 Python 服务做的宠物监控。
date: 2026-12-01
bilingual: true
series: dorm-server
part: 3
minutes_zh: 12
minutes_en: 11
scripts: [/assets/js/dorm-server.js]
---

<div class="l-en" lang="en" markdown="1">

## Game streaming

The laptop has an RTX 3060, so it can also run games for the TV. The setup is [Apollo](https://github.com/ClassicOldSong/Apollo) on the laptop and [Moonlight](https://moonlight-stream.org/) on the TV and the Mac. Apollo is a fork of Sunshine. It runs as a Windows service, captures the screen, encodes it on the GPU and streams it to Moonlight, which sends controller input back.

I installed it in the first week, didn't use it, and turned it off the next day. At the end of November I wanted to play small games on the TV, like Ace Attorney, and turned it back on.

### Setup

- Apollo's web UI only accepts connections from the laptop itself. I publish it with `tailscale serve` (like everything else in Part 1) and manage it from the Mac.
- Its firewall rules only allow the hotspot subnet and Tailscale's address ranges (`100.64.0.0/10` and `fd7a:115c:a1e0::/48`).
- The ViGEmBus driver lets Apollo create a virtual Xbox controller for input coming from Moonlight. My controller is a wired one plugged into the TV's USB port.
- The TV is 4K, but I stream at 1080p, 60 fps and 20 Mbps. The games I play don't need 4K, and 1080p puts much less load on the GPU and the network. The real bitrate during play is around 12 Mbps.

> **Pitfall:** The laptop has two GPUs (NVIDIA Optimus), and its built-in screen is connected to the Intel one. With only the built-in screen, Apollo could only find Intel's QuickSync encoder, and telling it to use the NVIDIA GPU broke encoder detection completely. Once an external monitor was connected to the HDMI port, which is wired to the NVIDIA GPU, Apollo found NVENC.
{: .pit}

> **Pitfall:** The TV paired fine but every stream failed with "connect error". Apollo gives newly paired devices only two permissions, listing apps and viewing a stream. They can't launch an app or send input. In the web UI, open the client list, edit the device and tick "launch apps" and the controller, keyboard and mouse permissions.
{: .pit}

### Controller lag

Sometimes the controller didn't respond for about a second. The network was the main suspect. With the TV on the laptop's hotspot, I pinged it for 45 seconds during a game: the median was 9 ms, but one ping in ten took over 47 ms, and the slowest took 61 ms. The hotspot keepalive (Part 4) also showed the TV missing a one-second ping 20 to 30 times a day.

The likely cause is the Wi‑Fi card. The laptop has one Intel AX201, and it does two jobs on two channels: it's a client on the campus network and it's the access point for the hotspot. One radio can only be on one channel at a time, so it switches back and forth.

One day the hotspot went down, and the TV fell back to campus Wi‑Fi. It stayed there after the hotspot came back. The stream then went from the laptop to the campus access point and on to the TV, through Tailscale and directly, without a relay. Tailscale reports that the campus network blocks UDP to the internet, but UDP between two devices on campus Wi‑Fi works. The same test gave a median of 4 ms, a 90th percentile of 31 ms and a maximum of 55 ms, and the game felt smoother.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

## 游戏串流

笔记本有一张 RTX 3060，也可以给电视跑游戏。我用的是笔记本上的 [Apollo](https://github.com/ClassicOldSong/Apollo) 加电视和 Mac 上的 [Moonlight](https://moonlight-stream.org/)。Apollo 是 Sunshine 的一个分支，装成 Windows 服务；它抓取屏幕画面，用显卡编码，串流给 Moonlight，Moonlight 再把手柄的操作传回来。

第一周我就装好了，可是没怎么用，第二天就关了。到了 11 月底，我想在电视上玩点《逆转裁判》这样的小游戏，又把它打开了。

### 设置

- Apollo 的网页管理界面只接受笔记本本机的访问。我用 `tailscale serve` 把它发布出去（和第 1 期里其他服务一样），在 Mac 上管理。
- 它的防火墙规则只放行热点网段和 Tailscale 的地址段（`100.64.0.0/10` 和 `fd7a:115c:a1e0::/48`）。
- 装了 ViGEmBus 驱动，Apollo 用它创建一个虚拟的 Xbox 手柄，接收 Moonlight 传回来的操作。我的手柄是有线的，插在电视的 USB 口上。
- 电视是 4K 的，但我串流用 1080p、60 帧、20 Mbps。我玩的游戏用不着 4K，1080p 对显卡和网络的压力小很多。实际玩的时候码率在 12 Mbps 左右。

> **坑：**这台笔记本是双显卡（NVIDIA Optimus），自带屏幕接在 Intel 核显上。只有自带屏幕的时候，Apollo 只找得到 Intel 的 QuickSync 编码器；强制让它用 NVIDIA 显卡，反而连编码器都检测不到了。后来 HDMI 口接了一台外接显示器（这个口连的是 NVIDIA 显卡），Apollo 才找到 NVENC。
{: .pit}

> **坑：**电视配对成功了，可每次串流都报 "connect error"。Apollo 给新配对的设备默认只有两项权限：列出应用和观看画面，不能启动应用，也不能发送操作。要在网页界面的客户端列表里编辑这台设备，勾上“启动应用”和手柄、键盘、鼠标的权限。
{: .pit}

### 手柄偶尔不跟手

有时候按手柄，大约一秒钟没反应。主要怀疑是网络。电视连着笔记本热点的时候，我在游戏中 ping 了它 45 秒：中位数 9 ms，但每十次里有一次超过 47 ms，最慢的 61 ms。第 4 期会讲到的热点保活脚本也显示，电视每天有 20 到 30 次一秒内没回 ping。

最可能的原因是网卡。笔记本只有一张 Intel AX201，它在两个信道上干两份活：作为客户端连校园网，同时作为热点的接入点。一个射频同一时间只能待在一个信道上，只能来回切换。

有一天热点断了，电视自己连回了校园网 Wi‑Fi，热点恢复以后它也没再连回来。于是串流变成从笔记本到校园网的无线 AP，再到电视，走 Tailscale，而且是直连，没有经过中继。Tailscale 显示校园网屏蔽了访问外网的 UDP，但校园网 Wi‑Fi 上两台设备之间的 UDP 是通的。同样的测试，中位数 4 ms，90 分位 31 ms，最大 55 ms，玩起来也更顺。

</div>

{% include dorm-server/stream-path.html %}

<div class="l-en" lang="en" markdown="1">

So the TV now stays on campus Wi‑Fi. One consequence: on campus Wi‑Fi the TV can't reach Jellyfin at the hotspot address `192.168.137.1:8096`, so the Jellyfin apps on the TV use the Tailscale address instead.

On the Mac, the stream stuttered every fraction of a second. The cause was macOS's AWDL interface, the Wi‑Fi link that AirDrop and similar features use. It switches the radio to another channel every 0.2–0.3 seconds.

### Streaming to a family member's or friend's phone

A family member/friend wanted to play from their iPhone, from outside campus. I added the streaming ports (47984, 47989 and 47998–48010) to the shared grant from Part 1. Pairing worked and the app list loaded, but starting a stream failed with "RTSP handshake failed, error 60". On the laptop, no connection ever arrived on the RTSP port.

The phone was on cellular data. My guess is that on that carrier network iOS converted the Tailscale address (a `100.x` IPv4 address) into a synthesized IPv6 address, which doesn't go into the Tailscale tunnel. I set Apollo to listen on IPv6 as well (`address_family = both`) so the phone could add the laptop by its Tailscale IPv6 address instead. That works from my Mac. When I wrote this, they hadn't tried it yet.

There's another limit for remote players. Because the campus network blocks UDP to the internet, Tailscale connections from outside campus usually go through Tailscale's relay servers, which caps the quality.

## A pet cam

I have a puppy that stays in a crate while I'm out. I wanted to see it, hear it and talk to it from my phone, and to get an alert when it cries. I had a spare Xiaomi 12. Pet cam apps exist, but the useful features usually need a subscription, so I built one.

It has three parts:

- **The camera page** (`/cam`), opened in Chrome on the Xiaomi.
- **The viewer page** (`/`), opened on my iPhone or Mac.
- **A small server** in Docker, written in Python with only the standard library. It serves the two pages, passes WebRTC setup messages between them, and sends alerts.

The video doesn't go through the server. Step through the figure to see how a viewing session works:

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

所以现在电视一直连校园网 Wi‑Fi。随之而来的一个变化是：在校园网上，电视访问不到热点地址 `192.168.137.1:8096` 上的 Jellyfin，电视上的 Jellyfin 客户端改用 Tailscale 地址。

Mac 上串流，画面每隔不到一秒就顿一下。原因是 macOS 的 AWDL，也就是隔空投送这类功能用的无线链路，它每 0.2–0.3 秒就把射频切到别的信道上去一下。

### 串流到家人/朋友的手机上

家人/朋友想在校外用 iPhone 玩。我在第 1 期的分享策略里加上了串流用的端口（47984、47989、47998–48010）。配对和应用列表都正常，可一开始串流就报 "RTSP handshake failed, error 60"。笔记本这边，RTSP 端口上一个连接都没收到。

对方的手机用的是蜂窝数据。我的猜测是，在那个运营商的网络上，iOS 把 Tailscale 地址（一个 `100.x` 的 IPv4 地址）转换成了一个合成的 IPv6 地址，而这个地址不会进 Tailscale 的隧道。我让 Apollo 同时监听 IPv6（`address_family = both`），这样手机可以改用笔记本的 Tailscale IPv6 地址来添加。我在 Mac 上试过，能连。写这篇的时候，对方还没试。

远程串流还有一个限制。校园网屏蔽了访问外网的 UDP，所以从校外过来的 Tailscale 连接一般要经过 Tailscale 的中继服务器，画质会受限。

## 宠物监控

我养了一只小狗，我不在的时候它待在笼子里。我想用手机看它、听它、跟它说话，它哭的时候能收到提醒。手边正好有一台闲置的小米 12。宠物监控的 App 有现成的，但有用的功能一般要订阅，所以我自己做了一个。

它分三部分：

- **摄像头页面**（`/cam`），在小米手机的 Chrome 里打开。
- **观看页面**（`/`），在我的 iPhone 或 Mac 上打开。
- **一个小服务器**，跑在 Docker 里，用 Python 写，只用标准库。它提供这两个页面，在两者之间转发 WebRTC 建立连接用的消息，再负责发提醒。

视频不经过服务器。可以一步一步看一次观看的过程：

</div>

{% include dorm-server/petcam-steps.html %}

<div class="l-en" lang="en" markdown="1">

### Setting up the phone

- Install Tailscale on it.
- Turn on "Stay awake while charging" in the developer options, and set Chrome and Tailscale to "no restrictions" for battery, so Android doesn't put them to sleep.
- Open `/cam`, grant camera and microphone access, and tap the page once. Browsers only allow camera access and sound to start after a tap. The page then keeps the screen on with a wake lock and stays black.

### Sharing it

For a family member/friend to watch, sharing the server isn't enough. The video comes straight from the phone, so the phone has to be shared with them too, and the access policy has to allow traffic from them to the phone. When only the server was shared, the viewer page stayed on "connecting to camera".

Shared machines can't start connections to the person they're shared with. That's fine here, because the viewer starts the call.

### Alerts

I didn't want to pay for a push service, so the server sends standard Web Push notifications itself. Web Push needs two pieces of cryptography: a signed token that identifies the server (VAPID, ES256) and encryption of each message for the receiving device (RFC 8291, `aes128gcm`). Both are implemented in Python with only the standard library, and tested against the example in RFC 8291. Notifications go through Apple's or Google's push service, which costs nothing.

On an iPhone, Web Push only works for a web app added to the Home Screen. Open the viewer page in Safari, choose Share → Add to Home Screen, open it from the icon and turn on alerts there.

The server sends at most one alert every 3 minutes, and none while someone is watching.

### Detecting whining

The first version used YAMNet, a general sound-classification model, running in the phone's browser and listening for "dog" and "bark". It never sent an alert. There were two reasons:

- My puppy rarely barks. It whines. On a synthetic whine, YAMNet's top answers were "cat" and "squeak", not "dog".
- Detection had never run on the phone at all. The model most likely failed to load in the phone's Chrome version, and the old page didn't report errors.

The current version doesn't use a model. A whine is a high, fairly pure tone whose pitch moves, so the detector looks for those features:

- a clear spectral peak between 400 and 3,000 Hz that stands well above the background noise at that frequency (the noise level is tracked separately for each frequency);
- the peak's pitch continuing from one frame to the next, so short pieces link up into one sound;
- not a steady beep (a pitch that doesn't move), and not a human voice (which has strong energy at 80–380 Hz).

The sensitivity setting decides how much whining within 3 seconds triggers an alert: 0.8, 0.5 or 0.3 seconds. Tests with synthetic whines pass at 48, 44.1 and 16 kHz. With real whining I'm still adjusting it.

> **Pitfall:** Android's voice processing (echo cancellation and noise suppression) treats a whine as noise and removes most of it. The camera page turns `echoCancellation` off when it opens the microphone.
{: .pit}

Each alert also saves a 6-second recording, which can be played from the viewer page. That's how I check whether an alert was real. When I deploy a new version, the camera page notices the change and reloads itself. Before I added that, every update meant walking over to the phone and refreshing it by hand.

## Next

Part 4 is about keeping all of this running. Most of it is about the hotspot.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

### 手机的设置

- 装上 Tailscale。
- 在开发者选项里打开“充电时保持唤醒”，把 Chrome 和 Tailscale 的电池策略设成“无限制”，免得被安卓休眠。
- 打开 `/cam`，允许摄像头和麦克风，再点一下页面。浏览器要求用户点一下，才允许启动摄像头和播放声音。之后页面用 wake lock 保持亮屏，画面保持全黑。

### 分享给别人

要让家人/朋友也能看，只分享服务器是不够的。视频是从手机直接发出去的，所以手机也要分享给对方，访问策略也要允许对方连到手机。只分享了服务器的时候，观看页面一直停在“正在连接摄像头”。

被分享的机器不能主动连对方，不过这里没关系，因为连接是观看的一方发起的。

### 提醒

我不想为推送服务付钱，所以服务器自己发标准的 Web Push 通知。Web Push 需要两样加密：一个证明服务器身份的签名令牌（VAPID，ES256），以及针对接收设备给每条消息加密（RFC 8291，`aes128gcm`）。两样都用只依赖标准库的 Python 实现，用 RFC 8291 里的示例测试过。通知经由苹果或谷歌的推送服务送达，不花钱。

在 iPhone 上，只有添加到主屏幕的网页应用才能收 Web Push。在 Safari 里打开观看页面，点“分享”→“添加到主屏幕”，再从图标打开，在里面开启提醒。

服务器最多每 3 分钟发一次提醒，有人在看的时候不发。

### 识别哼唧

第一版用的是 YAMNet，一个通用的声音分类模型，在手机浏览器里跑，听“狗”和“狗叫”。它一次提醒都没发过，原因有两个：

- 我的小狗很少叫，主要是嘤嘤地哼唧。拿一段合成的哼唧声测试，YAMNet 给出的前几名是“猫”和“吱吱声”，不是“狗”。
- 检测从来没在手机上跑起来过。模型很可能在那台手机的 Chrome 版本上加载失败了，而旧页面不报告错误。

现在这版不用模型。哼唧是一种音调偏高、比较纯、音高会变化的声音，检测器就找这个：

- 在 400 到 3000 Hz 之间有一个明显的频谱峰，比那个频率上的背景噪声高出很多（背景噪声对每个频率分别估计）；
- 这个峰的音高在相邻的帧之间是连续的，短的片段能连成一段声音；
- 不是音高不变的蜂鸣声，也不是人声（人声在 80–380 Hz 有很强的能量）。

灵敏度决定 3 秒内哼唧多久才提醒：0.8、0.5 或 0.3 秒。用合成的哼唧声在 48、44.1、16 kHz 下测试都能通过。真实的哼唧还在调。

> **坑：**安卓的语音处理（回声消除和降噪）会把哼唧当成噪声去掉大半。摄像头页面打开麦克风时要把 `echoCancellation` 关掉。
{: .pit}

每次提醒还会保存一段 6 秒的录音，能在观看页面上播放，我靠它判断提醒是不是真的。我部署新版本以后，摄像头页面会发现版本变了，自己刷新。加这个功能之前，每次更新都得走到手机旁边手动刷新。

## 下一期

第 4 期讲怎么让这一切一直稳定地跑，大部分内容和热点有关。

</div>
