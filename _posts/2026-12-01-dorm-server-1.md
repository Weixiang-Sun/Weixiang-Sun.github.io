---
title: Turning an idle gaming laptop into a server
title_zh: 起点：把闲置游戏本变成服务器
description: An idle Dell G15 on a campus network with no public IP, and the rules I set before installing anything.
description_zh: 一台闲置的 Dell G15，接在没有公网 IP 的校园网上，以及装东西之前定的几条规矩。
date: 2026-12-01
bilingual: true
series: dorm-server
part: 1
minutes_zh: 10
minutes_en: 9
scripts: [/assets/js/dorm-server.js]
---

<div class="l-en" lang="en" markdown="1">

I have a gaming laptop I no longer use, a Dell G15 5511: i7-11800H, RTX 3060, 32 GB of RAM, Windows 10. Its only job was running a hotspot so my HomePod could get online.

I needed the hotspot because of the campus network. The Wi‑Fi in my dorm is eduroam, which needs a personal 802.1X login, and a HomePod can't do that. The university has a separate network for devices, where you register a MAC address in advance, but the HomePod was flaky there even after registering, and the certificate setup was a pain. The easiest fix was to put the laptop on eduroam and share that connection with the HomePod through Windows' built-in Mobile Hotspot.

Using a computer with 32 GB of RAM only as a router seemed like a waste, so I turned it into a server. I didn't want research workloads on it, only things I'd use day to day or enjoy. Three weeks later, it does this:

- **Home theater.** A Jellyfin library that plays on the TV. Downloading, organizing and subtitles are mostly automatic.
- **Game streaming.** I play the laptop's games on the TV and on my Mac.
- **Pet cam.** An old Android phone pointed at my puppy's crate. I can watch, listen and talk, and my phone gets a push when the puppy cries.
- **A dashboard** that puts all of the above on one page.

This series has four parts. Part 1 covers the basic setup: how I reach the machine from outside, where everything is installed, how it starts again by itself after a reboot, and who can reach what.

## Reaching a campus machine from outside

The first problem was using a machine in my dorm room from the lab or anywhere else.

Campus Wi‑Fi doesn't hand out public IPs, and the university isn't going to forward ports for me, so the usual "open a port at home" approach was out. I used [Tailscale](https://tailscale.com/). You install a client on each device and sign in to the same account, and those devices join a private network (a tailnet) where they can reach each other no matter which network each one is on.

The cost is that any device that wants the server needs Tailscale installed and running. I was fine with that. I didn't want anything exposed to the public internet, and nobody else needed access. If family or friends want in later, I can give them their own access, which I cover below.

This is what the whole thing ended up looking like.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

我有一台不再用的游戏本，Dell G15 5511：i7-11800H、RTX 3060、32 GB 内存，装的是 Windows 10。它原来唯一的用处是开热点，给我的 HomePod 联网。

需要热点是因为学校的网络。宿舍里能用的是 eduroam，要用个人账号登录（802.1X），HomePod 这种设备登不上。学校另有一个设备网络，要提前注册 MAC 地址，可 HomePod 注册之后也时好时坏，各种证书签名又很麻烦。最省事的办法，是让笔记本连 eduroam，再用 Windows 自带的“移动热点”分享给 HomePod。

32 GB 内存的电脑只当路由器用，有点浪费，所以我把它改成了服务器。我不想在上面跑科研的东西，只放生活里用得上或者好玩的。三个星期下来，它现在做这些事：

- **家庭影院**：Jellyfin 影视库，电视上直接看；下载、整理、配字幕基本是自动的。
- **游戏串流**：在电视和 Mac 上玩笔记本里的游戏。
- **宠物监控**：一台旧安卓手机对着狗狗的笼子，能看、能听、能喊话，狗狗叫了会给手机推送。
- **一个导航页**，把上面这些放在一起。

这个系列一共 4 期。第 1 期讲基础设置：从外面怎么连进来、东西装在哪、重启以后怎么自己恢复，以及谁能访问什么。

## 在校园网里，从外面怎么连进来

第一个问题是，人在实验室或者外面的时候，怎么用宿舍里这台机器。

校园网没有公网 IP，我也不可能让学校帮我做端口映射，网上常见的“家里开个端口”的方案都用不上。我用的是 [Tailscale](https://tailscale.com/)：每台设备装一个客户端，登录同一个账号，这些设备就在同一个私有网络（tailnet）里，不管各自连的是哪个网，都能互相访问。

代价是，想访问服务器的设备都得装上 Tailscale 并保持开着。我觉得完全可以接受：我不打算把任何东西暴露到公网上，暂时也没有给外人用的需求。以后家人或朋友要用，单独给他们开权限就行，后面会讲。

下面这张图是整套东西最后的样子。

</div>

{% include dorm-server/arch.html %}

<div class="l-en" lang="en" markdown="1">

## A few rules before installing anything

Before installing anything I set four rules. Every service added since follows them.

### 1. Nothing on C:

Programs, configs and data all live under `E:\homeserver`. Media goes on `E:\Media` and the external drive, and C: is left to Windows. Moving or backing up the server means looking at one folder.

### 2. Services listen locally; Tailscale publishes them

Every service binds to `127.0.0.1` only, and `tailscale serve` publishes it as an HTTPS address on the tailnet:

```powershell
# one line per service: tailnet HTTPS port -> local port
tailscale serve --bg --https=5055 http://localhost:5055   # Seerr
tailscale serve --bg --https=7878 http://localhost:7878   # Radarr
```

Each service ends up at `https://homeserver.‹tailnet›.ts.net:‹port›`, with a certificate that Tailscale requests automatically. The Windows firewall has no open ports for these services, and other people on the campus network can't see them.

The one exception is devices on the hotspot. The TV didn't have Tailscale at first, so Jellyfin's port 8096 got a firewall rule that only allows the hotspot subnet, `192.168.137.0/24`.

### 3. Docker for everything that can run in Docker

Docker Desktop (on WSL2) with a single `compose.yaml` runs all the containers. Each one looks roughly like this:

```yaml
radarr:
  image: lscr.io/linuxserver/radarr
  ports:
    - "127.0.0.1:7878:7878"   # local only; tailscale serve handles the outside
  volumes:
    - radarr-config:/config    # config in a named volume
    - E:/Media:/media
    - D:/Media:/t9
  restart: unless-stopped
```

Jellyfin is the exception. It's installed as a native Windows service, so it starts at boot without waiting for a sign-in and reads the disks without going through Docker's file-sharing layer.

> **Pitfall:** Radarr, Sonarr and friends keep a SQLite database in their config. Don't put it on a mounted Windows folder. SQLite's file locking doesn't get along with WSL2's cross-OS file sharing, and the database can lock up or even corrupt. Use a Docker named volume.
{: .pit}

### 4. Everything is managed over SSH from the Mac

The laptop runs Windows' built-in OpenSSH server, key-only, used only over Tailscale. All maintenance happens from the Mac, and the laptop stays closed in a corner.

> **Pitfall:** Running `docker` in an SSH session fails with `logon session does not exist`. On Windows, Docker keeps its credentials in the Credential Manager by default, and an SSH session isn't an interactive logon, so it can't read them. The fix is a small wrapper script that points `DOCKER_CONFIG` at a config directory without a credential helper, then calls docker.
{: .pit}

## Starting again by itself after a reboot

After a reboot, everything should start again without anyone clicking anything. This machine has one limit I couldn't work around: eduroam only connects after a Windows user signs in. Between power-on and the sign-in, there's no network.

Given that, this is the startup order (Fig. 2 is one measured boot):

- sshd, Tailscale and Jellyfin are Windows services. They start at boot and don't depend on a sign-in.
- The hotspot is a scheduled task that runs at sign-in and then every 5 minutes, turning it back on if it's off.
- Docker Desktop is a desktop app, so it can only start after sign-in. It's also a scheduled task at sign-in, deliberately delayed by 2 minutes.
- Every container has `restart: unless-stopped`, so they come back as soon as Docker does.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

## 动手之前定的几条规矩

装东西之前我先定了四条规矩，之后每加一个服务都照着做。

### 1. 什么都不放 C 盘

所有程序、配置和数据都放在 `E:\homeserver` 下面，影视放在 `E:\Media` 和外接硬盘上，C 盘只留给系统。以后要迁移或者备份，只需要看一个目录。

### 2. 服务只监听本机，统一由 Tailscale 发布

每个服务只绑 `127.0.0.1`，再用 `tailscale serve` 把它发布成私有网络里的 HTTPS 地址：

```powershell
# 每个服务一行：tailnet 里的 HTTPS 端口 → 本机端口
tailscale serve --bg --https=5055 http://localhost:5055   # Seerr
tailscale serve --bg --https=7878 http://localhost:7878   # Radarr
```

这样每个服务的地址都是 `https://homeserver.‹tailnet›.ts.net:‹端口›`，证书由 Tailscale 自动申请。Windows 防火墙不用为这些服务开端口，同一个校园网里的其他人也看不到它们。

唯一的例外是热点上的设备。电视一开始没装 Tailscale，所以给 Jellyfin 的 8096 端口加了一条防火墙规则，只允许热点网段 `192.168.137.0/24` 访问。

### 3. 能用 Docker 的都用 Docker

Docker Desktop（基于 WSL2）加一个 `compose.yaml`，管理所有容器。每个容器大概长这样：

```yaml
radarr:
  image: lscr.io/linuxserver/radarr
  ports:
    - "127.0.0.1:7878:7878"   # 只绑本机，对外交给 tailscale serve
  volumes:
    - radarr-config:/config    # 配置放命名卷
    - E:/Media:/media
    - D:/Media:/t9
  restart: unless-stopped
```

Jellyfin 是例外，它直接装成了 Windows 服务：开机就启动，不用等人登录，读本地硬盘也不用经过 Docker 的文件共享层。

> **坑：**Radarr、Sonarr 这类服务的配置里有 SQLite 数据库。别把它放在挂载进来的 Windows 目录上，WSL2 的跨系统文件共享和 SQLite 的文件锁合不来，数据库容易锁死甚至损坏。放在 Docker 的命名卷里。
{: .pit}

### 4. 日常管理从 Mac 上 SSH 过去

笔记本开了 Windows 自带的 OpenSSH 服务器，只允许密钥登录，只在 Tailscale 上用。所有维护都在 Mac 上做，笔记本合上盖放在角落。

> **坑：**在 SSH 会话里直接跑 `docker` 会报 `logon session does not exist`。Docker 在 Windows 上默认把登录凭据存在“凭据管理器”里，而 SSH 会话不是交互式登录，读不到它。解决办法是包一层脚本：先把 `DOCKER_CONFIG` 指向一个不用凭据助手的配置目录，再调用 docker。
{: .pit}

## 重启以后自己恢复

重启以后，所有服务应该不用人手动操作就能恢复。这台机器有一个绕不开的限制：eduroam 要等 Windows 用户登录以后才会连上。开机之后、登录之前，它没有网络。

在这个前提下，启动顺序是这样排的（图 2 是一次实测）：

- sshd、Tailscale、Jellyfin 都是 Windows 服务，开机就起来，不依赖登录。
- 热点用一个计划任务，在用户登录时触发，之后每 5 分钟检查一次，关了就重新打开。
- Docker Desktop 是桌面程序，只能在登录以后启动。它也用计划任务，登录时触发，但故意延迟 2 分钟。
- 容器都设置了 `restart: unless-stopped`，Docker 一起来它们就跟着起来。

</div>

{% include dorm-server/boot.html %}

<div class="l-en" lang="en" markdown="1">

Docker waits 2 minutes because of the hotspot. Windows' hotspot runs on Internet Connection Sharing (ICS), and Docker Desktop creates WSL's virtual network adapters when it starts. If the two start at the same time, the ICS service often crashes: the hotspot comes on for a few seconds, turns itself off, and won't turn on again. Starting the hotspot first and Docker after it avoids this.

> **Pitfall:** Windows scheduled tasks come with a default "stop the task if it runs longer than 3 days" limit. Use one to launch something long-running like Docker Desktop, and Docker gets shut down after three days. Turn that limit off in the task's settings.
{: .pit}

## A dashboard

With this many services I couldn't remember all the ports. A [Homepage](https://gethomepage.dev/) dashboard runs on port 443, so opening `https://homeserver.‹tailnet›.ts.net` shows every service, in two groups:

- **Everyday:** the pet cam, the media library and requests. The pet cam tile shows whether the camera and bark detection are running, and the library tile shows whether Jellyfin is healthy.
- **Admin:** qBittorrent, Radarr, Sonarr, Bazarr, Prowlarr and changedetection.

> **Pitfall:** Homepage caches `services.yaml`. Restart the container after editing it.
{: .pit}

## Who can reach what

My own devices are on the tailnet and can reach everything. Family and friends don't join my tailnet. Instead, I use Tailscale's sharing to share just the server with their Tailscale account, and the access policy (grants) decides which ports they get:

```js
"grants": [
  // my own devices: every port
  {"src": ["autogroup:member"], "dst": ["*"], "ip": ["*"]},
  // people I share with: requests, the library and the pet cam only
  {"src": ["autogroup:shared"], "dst": ["*"], "ip": ["5055", "8920", "8790"]}
]
```

Game streaming got a few more ports later (Part 3). Fig. 3 shows the final access:

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

Docker 等 2 分钟是因为热点。Windows 的热点底层是 ICS（Internet 连接共享），而 Docker Desktop 启动时会创建 WSL 的虚拟网卡。两者同时启动时，ICS 服务经常崩溃：热点开了几秒就自己关掉，之后怎么开都开不起来。先开热点、再启动 Docker，就能避开这个问题。

> **坑：**Windows 计划任务默认带一个“任务运行超过 3 天就停止”的时限。用它启动 Docker Desktop 这种常驻程序，3 天后 Docker 会被直接关掉。要在任务设置里把这个时限去掉。
{: .pit}

## 导航页

服务多了以后端口记不住。我用 [Homepage](https://gethomepage.dev/) 做了一个导航页，放在 443 端口，直接打开 `https://homeserver.‹tailnet›.ts.net` 就能看到所有服务。页面分两组：

- **日常**：宠物监控、影视库、点播。宠物监控会直接显示摄像头和叫声检测是不是在运行，影视库会显示 Jellyfin 是否正常。
- **后台管理**：qBittorrent、Radarr、Sonarr、Bazarr、Prowlarr、changedetection。

> **坑：**Homepage 会缓存 `services.yaml`，改完配置要重启一下容器才生效。
{: .pit}

## 谁能访问什么

我自己的设备都在 tailnet 里，什么都能访问。家人或朋友不加进我的 tailnet，而是用 Tailscale 的“分享”功能，只把服务器这一台机器分享给对方的 Tailscale 账号，再用访问策略（grants）限定对方能用哪些端口：

```js
"grants": [
  // 我自己的设备：所有端口
  {"src": ["autogroup:member"], "dst": ["*"], "ip": ["*"]},
  // 分享进来的人：只开点播、影视库、宠物监控
  {"src": ["autogroup:shared"], "dst": ["*"], "ip": ["5055", "8920", "8790"]}
]
```

后来又给游戏串流加了几个端口（第 3 期）。最后的权限见图 3：

</div>

{% include dorm-server/access.html %}

<div class="l-en" lang="en" markdown="1">

A few things that are easy to miss:

- Tailscale's default policy lets everyone reach everything, and people you share with count as "everyone". **Change the policy before you share.**
- qBittorrent and Bazarr don't ask for a login on the tailnet. Only I can reach them, so I never set passwords. For the same reason, they must never be among the shared ports.
- People you share with can't use Tailscale's short hostnames. They have to use the full `homeserver.‹tailnet›.ts.net`.
- A shared machine is quarantined: the other person can connect to it, but it can't open connections to them. Web services aren't affected.
- The dashboard on port 443 isn't shared, so family and friends use each service's own link.

## Backups

Every config and script lives in a private GitHub organization, split into three private repositories:

- `homeserver-stack`: the compose file, the Homepage config, Jellyfin's config files, the scheduled tasks as XML, and the list of `tailscale serve` ports.
- `homeserver-scripts`: all the maintenance and troubleshooting scripts.
- `petcam`: the pet cam.

To sync, an export script on the server picks out the files to keep and bundles them, and the Mac pulls the bundle down. Before anything is pushed, it's scanned for keys, passwords and email addresses, and the sync stops if anything turns up. Then it commits and pushes. Media, databases, logs and scratch backups never go into the repos.

## Next

Part 2 is about what the machine is mostly used for, the home theater: Jellyfin and the TV apps, automated downloads and filing, the problems with the external drive, and why some subtitle formats make a film stutter.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

这里有几个容易忽略的地方：

- Tailscale 默认的策略是“所有人可以访问所有设备”，分享进来的人也算在“所有人”里。**一定要先改策略，再分享。**
- qBittorrent 和 Bazarr 在 tailnet 里不用登录。只有我能访问它们，所以没设密码。也因此，它们不能出现在分享出去的端口里。
- 分享进来的人用不了 Tailscale 的短主机名，只能用完整域名 `homeserver.‹tailnet›.ts.net`。
- 被分享的机器是隔离的：对方可以连它，它不能主动连对方。网页类的服务不受影响。
- 导航页在 443 端口，没有分享出去，所以家人/朋友直接用各个服务自己的链接。

## 备份

所有配置和脚本都放进了一个 GitHub 私有组织，分成三个私有仓库：

- `homeserver-stack`：compose 文件、Homepage 配置、Jellyfin 的配置文件、计划任务的 XML，以及 `tailscale serve` 的端口列表；
- `homeserver-scripts`：所有维护和排查用的脚本；
- `petcam`：宠物监控。

同步的流程是：服务器上的导出脚本把要备份的文件挑出来打包，Mac 把包拉回来；推送之前先扫一遍有没有密钥、密码或邮箱，扫到就中止，没问题再提交、推送。影视文件、数据库、日志和各种临时备份都不进仓库。

## 下一期

第 2 期讲这台机器最主要的用途，家庭影院：Jellyfin 和电视上的客户端、下载和整理的自动化、外接硬盘的几个问题，以及为什么有些字幕格式会让电影卡住。

</div>
