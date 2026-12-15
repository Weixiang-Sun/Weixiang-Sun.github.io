---
title: Keeping it running
title_zh: 让它一直稳定地跑
description: What broke in the first three weeks, how I found the causes from event logs over SSH, and the hotspot problem that took longest to fix.
description_zh: 头三个星期坏过哪些东西，怎么通过 SSH 翻事件日志找原因，以及花时间最长的热点问题。
date: 2026-12-01
bilingual: true
series: dorm-server
part: 4
minutes_zh: 11
minutes_en: 10
scripts: [/assets/js/dorm-server.js]
---

<div class="l-en" lang="en" markdown="1">

A server in a dorm room has no one watching it. I'm away most of the day, and when something breaks I find out because the TV can't play or the pet cam won't connect. So most of the work after the first week went into two things: finding out why something failed after the fact, and making the common failures fix themselves.

Fig. 1 lists everything that went wrong in the first three weeks.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

宿舍里的服务器没人看着。我白天大多不在，出了问题，往往是电视放不了、宠物监控连不上的时候才知道。所以第一周之后，大部分工作在两件事上：事后查清楚为什么出问题，以及让常见的问题能自己恢复。

图 1 列出了头三个星期出过的所有问题。

</div>

{% include dorm-server/incidents.html %}

<div class="l-en" lang="en" markdown="1">

## Finding causes over SSH

I don't use the laptop's screen, so every investigation happens over SSH from the Mac, mostly by reading Windows event logs with PowerShell. These are the logs that answered most questions:

| Log | Events | What they tell you |
|---|---|---|
| System | Kernel-Power 41, bug check codes | unexpected reboots and blue screens |
| System | Netwtw10 5002, 5005, 5007, 5032 | the Intel Wi‑Fi driver timing out and resetting the card |
| Application | Application Error, `svchost` / `ipnathlp.dll` | the ICS service crashing |
| WLAN-AutoConfig/Operational | 20019, 11004 | a device joining the hotspot (with its MAC address), a device leaving |
| Storage-Storport/Operational | 551, 552 | a disk being removed and arriving again |

I keep two kinds of scripts. Read-only ones collect logs and state, and I can run them any time. Scripts that change something are separate and do one thing each. Changes to drivers I make at the laptop in person, because if the Wi‑Fi driver breaks, SSH goes with it.

## The HomePod and the hotspot

The hotspot was the least reliable part of the whole setup, and the HomePod had the most trouble staying on it.

### Dropping off and not coming back

The HomePod would join the hotspot, leave within 5 to 17 minutes, and sometimes stop trying to rejoin for hours until I unplugged it. The TV, on the same hotspot, stayed connected all day. The HomePod is less than 2 meters away, so signal strength was unlikely.

This matches a known problem with the Intel AX201 and Windows' Mobile Hotspot: clients that go idle and enter power saving get disconnected after about 5 minutes and don't come back until their Wi‑Fi is toggled. Other users reported that only an older driver fixed it.

I tried the cheap fix first. A scheduled task pings every hotspot client every 20 seconds, so the HomePod never goes idle long enough to be dropped. After that, its connections lasted 7.3, 6.6 and 2.2 hours instead of minutes. It still occasionally left and didn't try to rejoin, once for almost 4 hours.

### An older driver

The driver store already had an older Intel driver (22.150). I switched to it and rebooted. The HomePod stopped dropping. Then the laptop blue-screened four times in four days, every time with bug check 0xD1 in the Intel Wi‑Fi driver, and every time at the same instruction. A crash at the same instruction every time points to a bug in that driver version, not to failing hardware.

I went back to the newer driver (23.160). The blue screens stopped, and the HomePod went back to relying on the keepalive.

## A hotspot that only a reboot could fix

The second problem showed up on both drivers. Four times between 11-17 and 12-01, the driver logged a firmware timeout (Netwtw10 5005/5007) and reset the card. eduroam came back on its own within seconds, but the hotspot dropped every client and went off. Every attempt to turn it back on crashed the ICS service, and the hotspot fell back to off within five seconds.

Only a reboot fixed it. A reboot needs someone at the laptop to sign in, because eduroam doesn't connect before sign-in, so each card hang meant the TV and HomePod were offline until I got back.

On 12-01 it happened again, and this time I compared the order of events in detail. About 11 seconds after the card reset, Windows' virtual switch logged that it had rebuilt the network adapter for WSL, before anything touched the hotspot. After that, every hotspot start crashed `ipnathlp.dll` at the same offset.

The reason is in how WSL2 sets up networking. Its NAT network is a Host Network Service (HNS) network of type "ICS", run by the same SharedAccess service that runs the Mobile Hotspot. WSL's source code confirms this. When the card resets, that network is rebuilt first, and the service is left in a state where starting the hotspot crashes it. `wsl --shutdown` doesn't remove the network, and the service refuses to stop while the network exists. This is probably also why the hotspot crashed in Part 1 when Docker started at the same time.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

## 通过 SSH 找原因

我不用笔记本的屏幕，所以每次排查都是在 Mac 上 SSH 过去，主要用 PowerShell 翻 Windows 的事件日志。大部分问题都是从这几个日志里找到答案的：

| 日志 | 事件 | 说明什么 |
|---|---|---|
| System | Kernel-Power 41、蓝屏代码 | 意外重启和蓝屏 |
| System | Netwtw10 5002、5005、5007、5032 | Intel 网卡驱动超时，复位了网卡 |
| Application | Application Error，`svchost` / `ipnathlp.dll` | ICS 服务崩溃 |
| WLAN-AutoConfig/Operational | 20019、11004 | 有设备连上热点（带 MAC 地址）、有设备断开 |
| Storage-Storport/Operational | 551、552 | 硬盘被移除、重新出现 |

脚本我分成两类。只读的脚本收集日志和状态，随时可以跑。会改东西的脚本单独放，每个只做一件事。换驱动这种事，我都是在电脑跟前做，因为网卡驱动一旦出问题，SSH 也就断了。

## HomePod 和热点

热点是整套系统里最不可靠的部分，而热点上连接问题最多的设备是 HomePod。

### 掉线以后不再重连

HomePod 连上热点以后，5 到 17 分钟就会断开，有时之后好几个小时都不再尝试重连，直到我拔电重启它。同一个热点上的电视却一整天都连着。HomePod 离笔记本不到 2 米，信号应该不是问题。

这和 Intel AX201 加 Windows 移动热点的一个已知问题吻合：客户端空闲、进入省电状态以后，大约 5 分钟就会被断开，要等它自己的 Wi‑Fi 开关一次才会回来。其他用户反馈，只有换旧版驱动能解决。

我先试了最省事的办法：一个计划任务每 20 秒 ping 一遍热点上的所有设备，让 HomePod 不会空闲到被踢掉。之后它每次连接能保持 7.3、6.6、2.2 个小时，而不是几分钟。但偶尔还是会断开以后不再重连，有一次将近 4 个小时。

### 换旧版驱动

驱动库里本来就有一个旧版的 Intel 驱动（22.150）。我换过去，重启。HomePod 不掉了，可笔记本开始蓝屏：四天蓝屏四次，每次都是 0xD1，都在 Intel 网卡驱动里，而且每次都是同一条指令。每次都崩在同一条指令上，说明是这个版本驱动的 bug，不是硬件坏了。

我换回了新版驱动（23.160）。蓝屏没了，HomePod 又回到靠保活任务维持连接。

## 只有重启才能修好的热点

第二个问题在两个版本的驱动上都出现过。11 月 17 日到 12 月 1 日之间一共四次，驱动报固件超时（Netwtw10 5005/5007），把网卡复位。eduroam 几秒内自己恢复，热点却会踢掉所有设备，然后关掉。之后每次尝试重开，ICS 服务都会崩，热点在五秒内又变回关闭。

只有重启能解决。而重启需要有人在电脑跟前登录，因为 eduroam 登录之前连不上。所以每次网卡卡死，电视和 HomePod 就一直断着，直到我回来。

12 月 1 日又出了一次。这次我把事件的先后顺序仔细对了一遍：网卡复位大约 11 秒后，在任何人动热点之前，Windows 的虚拟交换机就记录了它重建了 WSL 的虚拟网卡。从那以后，每次开热点，`ipnathlp.dll` 都崩在同一个位置。

原因在 WSL2 的网络实现上。它的 NAT 网络是一个类型为 “ICS” 的 HNS（主机网络服务）网络，和移动热点由同一个 SharedAccess 服务管理。WSL 的源代码里能看到这一点。网卡复位以后，这个网络先被重建，SharedAccess 服务就处在一个一开热点就崩的状态。`wsl --shutdown` 不会删掉这个网络，而只要这个网络还在，SharedAccess 服务就停不下来。第 1 期里 Docker 和热点同时启动时的崩溃，多半也是这个原因。

</div>

{% include dorm-server/ics.html %}

<div class="l-en" lang="en" markdown="1">

So the fix is to take WSL's network down completely, restart the service, start the hotspot, and only then let WSL and Docker come back. The steps are in Fig. 2. I put them in a script and a scheduled task, and changed the hotspot watchdog:

- It runs every 5 minutes, and also 1 minute after the driver logs a card error (events 5002 and 5007).
- If the hotspot is off and there was no card error in the last 30 minutes, it turns the hotspot on.
- If there was a card error, it runs the recovery task instead.
- It runs the recovery at most 4 times in 24 hours. After that it writes a marker file and stops trying until the next boot, so a deeper problem doesn't cause a restart loop.

> **Pitfall:** Changing a scheduled task with `Set-ScheduledTask` removes the repetition from its sign-in trigger until the next sign-in. The watchdog silently stopped repeating. I added a separate time-based trigger that repeats every 5 minutes.
{: .pit}

> **Pitfall:** The old watchdog had left a "gave up" marker file for the current boot. The new watchdog read it and did nothing, without any error. Delete old state files when you replace a script.
{: .pit}

I also changed one card setting, MIMO power save mode, from "Auto SMPS" to "No SMPS". Intel documents it as a workaround for some disconnect problems. I don't have evidence that it helps here.

## What's still open

- **Sign-in after every reboot.** eduroam uses my personal account and needs a Windows sign-in, so the laptop can't come back fully on its own after a reboot.
- **One radio doing two jobs.** The card hangs are less harmful now, but they still happen, and the HomePod still drops sometimes. Two changes would remove the cause. My room has an Ethernet wall jack, which I haven't tested yet. (Tried it on Dec 14: this jack has no network.) If it works, the laptop could use it for the internet and leave the Wi‑Fi card only for the hotspot. The other option is a small travel router that replaces the hotspot entirely. I haven't found the university's rules on personal routers yet.

That's the end of this series.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

所以修法是：把 WSL 的网络彻底拆掉，重启服务，开热点，最后才让 WSL 和 Docker 回来。步骤在图 2 里。我把它写成了脚本和一个计划任务，并改了热点的看门狗：

- 每 5 分钟跑一次；驱动报网卡错误（事件 5002 和 5007）以后 1 分钟也跑一次。
- 热点关着、而且最近 30 分钟没有网卡错误，就直接打开热点。
- 如果有网卡错误，就改跑恢复任务。
- 24 小时内最多恢复 4 次。超过以后写一个标记文件，这次开机内不再尝试，免得更深层的问题导致反复重启。

> **坑：**用 `Set-ScheduledTask` 改计划任务，会把登录触发器上的“重复”设置去掉，直到下次登录才恢复。看门狗就这样悄悄地不再重复运行了。我另外加了一个按时间触发、每 5 分钟重复的触发器。
{: .pit}

> **坑：**旧的看门狗给这次开机留了一个“已放弃”的标记文件，新的看门狗读到它就什么都不做，也不报错。替换脚本的时候，要把旧的状态文件一起删掉。
{: .pit}

我还改了一个网卡设置：MIMO 省电模式从 “Auto SMPS” 改成 “No SMPS”。Intel 的文档把它列为某些断线问题的解决办法。我没有证据说明它在这里有用。

## 还没解决的

- **每次重启都要登录。**eduroam 用的是我的个人账号，必须登录 Windows 才会连上，所以重启以后笔记本没法完全自己恢复。
- **一个射频干两份活。**网卡卡死的影响已经小多了，但还会发生，HomePod 也还是会偶尔掉线。有两个办法能去掉根源。我屋里墙上有网口，还没试过能不能用（12 月 14 日试过了，这个网口没有网）；能用的话，笔记本可以用网线上网，网卡只负责热点。另一个办法是买一个小的旅行路由器，完全替代热点。学校对个人路由器有什么规定，我还没查到。

这个系列就到这里。

</div>
