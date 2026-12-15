---
title: Why remote playback stuttered
title_zh: 异地看片为什么卡
description: A family member/friend in Seattle could barely stream from my dorm. Packet loss on the campus uplink plus distance was the cause, and a separate Tailscale node using BBR fixed it.
description_zh: 家人/朋友在西雅图，看我宿舍服务器上的剧基本放不动。原因是校园网上行有丢包、距离又远；最后用一个跑 BBR 的独立 Tailscale 节点解决了。
date: 2026-12-12
bilingual: true
series: dorm-server
part: 5
minutes_zh: 10
minutes_en: 9
scripts: [/assets/js/dorm-server.js]
---

<div class="l-en" lang="en" markdown="1">

About ten days after I finished the four parts of this series, a new problem came up. A family member/friend in Seattle tried to watch a show from the library on their iPhone, and it barely played. The episode was 14.6 Mbps. It arrived at about 1 Mbps, and they gave up.

They were watching Jellyfin in Safari, through the `tailscale serve` address from Part 1. The Tailscale connection between the phone and the laptop was direct, not through a relay, with a round trip of about 56–96 ms. So the problem wasn't Tailscale's relays.

## The campus uplink isn't capped

The first guess was that the campus network limits upload. I uploaded test data from the laptop to public speed-test servers at different distances, once with one connection and once with four in parallel:

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

这个系列的四期写完大约十天后，出了一个新问题。家人/朋友在西雅图，用 iPhone 看我影视库里的一部剧，基本放不动。那一集的码率是 14.6 Mbps，实际传过去只有 1 Mbps 左右，对方就放弃了。

对方是在 Safari 里看的 Jellyfin，用的是第 1 期里那个 `tailscale serve` 的地址。手机和笔记本之间的 Tailscale 连接是直连的，没有走中继，往返时间大约 56–96 ms。所以问题不在 Tailscale 的中继上。

## 校园网的上行没有限速

第一个猜测是校园网限制了上传。我从笔记本向不同距离的公共测速服务器上传数据，分别用 1 个连接和 4 个并行连接：

</div>

{% include dorm-server/upload-distance.html %}

<div class="l-en" lang="en" markdown="1">

Four connections together reached 52–59 Mbps to a nearby server, so the total upload isn't limited. But a single connection fell from 13–16 Mbps nearby to 3.1 Mbps to New York and 1.9 Mbps to Los Angeles. My Mac on the same network showed the same pattern. Going by these numbers, one connection to Seattle would get about 1.5–2 Mbps.

## Packet loss and distance

This pattern matches what packet loss does to TCP. Most TCP connections, including Windows' default, use a loss-based congestion control algorithm (CUBIC). It treats every lost packet as a sign of congestion and cuts its sending rate, then raises it again gradually. The longer the round trip, the slower it recovers. A rough formula says a single connection's speed is proportional to 1 / (RTT × √loss). With four connections, each one has its own sending rate, so the total is close to four times higher.

I estimated the laptop's upload loss by counting TCP retransmissions while uploading 10 MB test files, minus the background rate. It was about 1.1–1.4%, once 4.6%. (Windows counts retransmissions for the whole system, so qBittorrent's seeding may be included.) With 1.2% loss and Seattle's round trip, the formula gives about 2 Mbps for one connection. Try other values:

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

4 个连接加起来，到附近的服务器能跑 52–59 Mbps，说明总的上传没有被限制。可单个连接从附近的 13–16 Mbps，降到纽约的 3.1 Mbps、洛杉矶的 1.9 Mbps。我的 Mac 在同一个网络上，结果也是同样的规律。按这些数字推算，单个连接到西雅图大约只有 1.5–2 Mbps。

## 丢包加上距离

这个规律和丢包对 TCP 的影响一致。大部分 TCP 连接，包括 Windows 默认的，用的都是基于丢包的拥塞控制算法（CUBIC）。每丢一个包，它就认为网络拥塞了，把发送速度降下来，然后再慢慢加上去。往返时间越长，恢复得越慢。有一个粗略的公式：单个连接的速度和 1 /（RTT × √丢包率）成正比。4 个连接各自有各自的发送速度，所以合计接近 4 倍。

我在上传 10 MB 测试文件的时候数了 TCP 重传次数，减去平时的基线，估出笔记本上行的丢包率大约 1.1–1.4%，有一次是 4.6%。（Windows 的重传计数是全系统的，可能包括 qBittorrent 做种的流量。）按 1.2% 的丢包率和西雅图的往返时间，公式算出单个连接大约 2 Mbps。可以试试别的数值：

</div>

{% include dorm-server/tcp-calc.html %}

<div class="l-en" lang="en" markdown="1">

Two other observations fit this:

- Their game streaming worked. Moonlight at 720p and 30 fps averaged about 2 Mbps over three minutes and looked smooth to them. Moonlight sends over UDP at a fixed rate and uses error correction to cover lost packets, so it doesn't slow down when packets are lost.
- Jellyfin didn't limit the bitrate. Requests through `tailscale serve` reach Jellyfin from `127.0.0.1`, so Jellyfin treats the phone as being on the local network and sends the full-quality file.

## Changing the TCP sender

Linux has a different congestion control algorithm, BBR. Instead of reacting to each lost packet, BBR measures the connection's bandwidth and minimum round-trip time and sends at the rate it measured. Occasional random loss doesn't make it slow down much.

I couldn't switch the existing path to BBR. With `tailscale serve`, the phone's TCP connection ends inside the Tailscale process on Windows, which has its own TCP implementation (from gVisor) that uses CUBIC, and Windows' own TCP uses CUBIC too.

Docker Desktop, however, runs a Linux kernel, and its kernel includes the BBR module. So I added a second Tailscale node that runs in Linux:

- A Tailscale container in kernel mode, with a TUN device. TCP connections to this node end in the Linux kernel. In its network namespace, the congestion control is set to BBR.
- An nginx container that shares that network namespace and forwards everything on port 80 to Jellyfin on the Windows host.

Roughly:

```yaml
jf-remote-ts:
  image: tailscale/tailscale:stable
  hostname: jellyfin-remote
  environment:
    - TS_USERSPACE=false               # kernel mode, so Linux TCP is used
    - TS_STATE_DIR=/var/lib/tailscale
  volumes:
    - jf-remote-ts-state:/var/lib/tailscale
  devices:
    - /dev/net/tun:/dev/net/tun
  cap_add: [NET_ADMIN]
  sysctls:
    net.ipv4.tcp_congestion_control: bbr
  restart: unless-stopped

jf-remote-proxy:
  image: nginx:alpine
  network_mode: service:jf-remote-ts   # same network as the Tailscale node
  volumes:
    - ./jf-remote/nginx.conf:/etc/nginx/conf.d/default.conf:ro   # proxy_pass http://host.docker.internal:8096
  restart: unless-stopped
```

The new node, `jellyfin-remote`, is shared only with them, and the access policy allows only port 80 on it. They open `http://` plus the node's Tailscale address. The connection is still encrypted, because it runs inside Tailscale's WireGuard tunnel.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

另外两个现象也对得上：

- 对方玩游戏串流是正常的。Moonlight 用 720p、30 帧，三分钟平均 2 Mbps 左右，对方说很流畅。Moonlight 用 UDP 按固定码率发送，靠纠错码弥补丢掉的包，丢包的时候不会降速。
- Jellyfin 没有限制码率。经过 `tailscale serve` 的请求，在 Jellyfin 看来来自 `127.0.0.1`，它就以为手机在局域网里，直接发原画质的文件。

## 换掉发送端的 TCP

Linux 有另一种拥塞控制算法，BBR。它不是每丢一个包就降速，而是测量这条连接的带宽和最小往返时间，按测到的速度发送。偶尔随机丢几个包，它不会怎么降速。

原来那条路没法改成 BBR。用 `tailscale serve` 的时候，手机的 TCP 连接终止在 Windows 上的 Tailscale 进程里，它用的是自带的 TCP 实现（来自 gVisor），算法是 CUBIC；Windows 自己的 TCP 也是 CUBIC。

不过 Docker Desktop 跑的是 Linux 内核，而且内核里带着 BBR 模块。所以我加了第二个 Tailscale 节点，跑在 Linux 里：

- 一个 Tailscale 容器，用内核模式（TUN 设备）。连到这个节点的 TCP 连接终止在 Linux 内核里。在它的网络命名空间里，拥塞控制设成 BBR。
- 一个 nginx 容器，和它共用同一个网络命名空间，把 80 端口收到的请求全部转给 Windows 上的 Jellyfin。

大致是这样：

```yaml
jf-remote-ts:
  image: tailscale/tailscale:stable
  hostname: jellyfin-remote
  environment:
    - TS_USERSPACE=false               # 内核模式，这样用的是 Linux 的 TCP
    - TS_STATE_DIR=/var/lib/tailscale
  volumes:
    - jf-remote-ts-state:/var/lib/tailscale
  devices:
    - /dev/net/tun:/dev/net/tun
  cap_add: [NET_ADMIN]
  sysctls:
    net.ipv4.tcp_congestion_control: bbr
  restart: unless-stopped

jf-remote-proxy:
  image: nginx:alpine
  network_mode: service:jf-remote-ts   # 和 Tailscale 节点共用网络
  volumes:
    - ./jf-remote/nginx.conf:/etc/nginx/conf.d/default.conf:ro   # proxy_pass http://host.docker.internal:8096
  restart: unless-stopped
```

新节点叫 `jellyfin-remote`，只分享给对方，访问策略只放行它的 80 端口。对方打开 `http://` 加这个节点的 Tailscale 地址就行。连接仍然是加密的，因为它走在 Tailscale 的 WireGuard 隧道里。

</div>

{% include dorm-server/relay-path.html %}

<div class="l-en" lang="en" markdown="1">

## The result

I watched the connections from inside the container (`ss -tin`) while they played an episode through the new node:

| | Before (`tailscale serve`) | After (BBR node) |
|---|---|---|
| What the phone received | about 1 Mbps | 18–20 Mbps in bursts |
| Connections | 1 | 3 in parallel, 4.5–8 Mbps each |
| Minimum round trip | | about 56 ms |
| Retransmitted data during bursts | | about 2.5% |
| BBR's bandwidth estimate per connection | | 50–70 Mbps |

Safari fetches the video in segments, in bursts over three connections, and then waits. Most of the time the send queue on the laptop was empty: the sender had nothing more to send, so the limit was how fast data was requested and supplied, not the network. The loss didn't go away. About 2.5% of the data was retransmitted during the bursts, and BBR didn't lower its sending rate because of it.

I haven't yet seen the 14.6 Mbps episode play through the new node. The bursts already reach 18–20 Mbps, and BBR estimates more bandwidth than that, so it should be enough.

> **Pitfall:** My first test of BBR was to upload from a container to a public speed-test server. BBR and CUBIC containers got the same speeds. `ss` showed a round trip of about 1 ms, and the connection was limited by the receive window. Docker Desktop proxies containers' TCP connections to the internet, so the test was measuring Docker's proxy. Only connections inside the Tailscale tunnel run end to end from the container's kernel, so the only real test was playback on their phone.
{: .pit}

## What's next

They'll be in Singapore for a while later. From campus, the round trip to Singapore is about 253 ms, and with that the calculator above gives under 0.5 Mbps for a normal TCP connection. I'll test the BBR node from there when the time comes. I'd also like to try the Ethernet wall jack from Part 4. If the loss comes from the Wi‑Fi link between the laptop and the campus access point, a cable would remove it. (Tried it on Dec 14: this jack has no network.)

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

## 结果

对方用新节点看一集的时候，我在容器里看着这些连接（`ss -tin`）：

| | 之前（`tailscale serve`） | 之后（BBR 节点） |
|---|---|---|
| 手机实际收到 | 1 Mbps 左右 | 阵发 18–20 Mbps |
| 连接数 | 1 | 3 个并行，每个 4.5–8 Mbps |
| 最小往返时间 | | 约 56 ms |
| 阵发期间重传的数据 | | 约 2.5% |
| BBR 对每个连接的带宽估计 | | 50–70 Mbps |

Safari 是分段取视频的：用三个连接一阵一阵地下，下完一段就等着。大部分时间笔记本这边的发送队列是空的，也就是发送端手上没有更多数据可发，限制速度的是请求和供数据的快慢，不是网络。丢包并没有消失，阵发期间大约 2.5% 的数据要重传，但 BBR 没有因此降低发送速度。

14.6 Mbps 的那集，我还没看到它通过新节点播放。不过阵发速度已经到了 18–20 Mbps，BBR 估计的带宽比这还高，应该够了。

> **坑：**我第一次测 BBR，是从容器向公共测速服务器上传。BBR 和 CUBIC 两个容器测出来的速度一样。`ss` 显示往返时间只有 1 ms 左右，连接卡在接收窗口上。Docker Desktop 会代理容器访问外网的 TCP 连接，所以测到的是 Docker 的代理。只有走 Tailscale 隧道的连接，才是从容器的内核一直连到对端，所以只能用对方手机上的实际播放来测。
{: .pit}

## 接下来

对方之后会在新加坡待一段时间。从学校到新加坡的往返时间大约 253 ms，按上面的计算器，普通的 TCP 连接不到 0.5 Mbps。到时候我会从那边测一下 BBR 节点。我还想试试第 4 期提到的墙上网口：如果丢包出在笔记本和校园网 AP 之间的无线链路上，换成网线就能去掉。（12 月 14 日试过了，这个网口没有网。）

</div>
