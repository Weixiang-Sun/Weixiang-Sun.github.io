---
title: A home theater
title_zh: 家庭影院
description: Jellyfin on the laptop, two ways of getting films into it, an external SSD that wrote at 2 MB/s, and why some subtitle formats made 4K films stutter.
description_zh: 笔记本上的 Jellyfin、片子进库的两条路、一块写入只有 2 MB/s 的移动硬盘，以及为什么有些字幕格式会让 4K 电影卡住。
date: 2026-12-01
bilingual: true
series: dorm-server
part: 2
minutes_zh: 14
minutes_en: 13
scripts: [/assets/js/dorm-server.js]
---

<div class="l-en" lang="en" markdown="1">

Most of what this laptop does is serve films and shows to the TV in my room. The media server is [Jellyfin](https://jellyfin.org/), installed as a Windows service (Part 1 explains why it isn't in Docker). It has two libraries, Movies and Shows. Each library reads one folder on the internal E: drive and one on a 4 TB Samsung T9 external SSD.

The TV is a Hisense 55U65QF with Fire TV built in. I use two apps on it:

- the official Jellyfin app, which plays through Android's ExoPlayer;
- [Wholphin](https://github.com/damontecres/Wholphin), a third-party Jellyfin app that can also play through MPV. It isn't in the Fire TV app store, so I sideloaded it.

Which app plays a given film better depends on its subtitle format. That's the last section of this post.

## Two ways into the library

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

这台笔记本最主要的工作，是给我屋里的电视放电影和剧。影视库服务器用的是 [Jellyfin](https://jellyfin.org/)，装成了 Windows 服务（为什么不放 Docker 里，第 1 期讲过）。它有电影和剧集两个库，每个库读两个文件夹：一个在内置的 E 盘，一个在 4 TB 的三星 T9 移动固态硬盘上。

电视是海信 55U65QF，内置 Fire TV。上面装了两个客户端：

- 官方的 Jellyfin 客户端，用安卓的 ExoPlayer 播放；
- [Wholphin](https://github.com/damontecres/Wholphin)，第三方的 Jellyfin 客户端，可以改用 MPV 播放。Fire TV 的应用商店里没有，我是侧载装的。

后来发现，一部片子用哪个客户端播更好，取决于它的字幕格式。这是本期最后一节的内容。

## 片子进库的两条路

</div>

{% include dorm-server/pipeline.html %}

<div class="l-en" lang="en" markdown="1">

### The manual route: Quark cloud drive

Some things are easier to find as cloud-drive shares. I save those to my own Quark (夸克网盘) drive, download them with the Quark Windows client on the laptop, and then file them by hand. Jellyfin matches titles much more reliably when files follow its naming convention, so I use the same layout as Radarr and Sonarr:

```text
Movies\Farewell My Concubine (1993)\Farewell My Concubine (1993).mkv
Shows\Friends (1994)\Season 01\Friends S01E01.mkv
```

Three things came up while filing:

- Some shared folders include advertising images, 1–2 MB PNG files with a website in the name. I delete them while filing.
- One film came as a Blu-ray disc folder (`BDMV`), with the film as a single 35.9 GB `.m2ts` file. Jellyfin can play that, but chapters and track languages are lost. I remuxed it into an MKV with ffmpeg's `-c copy`, which copies the streams without re-encoding. It took 104 seconds. The chapters came from the disc's playlist (`.mpls`) and the track languages from the clip info (`.clpi`). By default ffprobe didn't see the PGS subtitle tracks. Raising `-analyzeduration` and `-probesize` to 100M fixed that.
- In PowerShell, square brackets in a path act as wildcards, so a folder like `Film (2020) [tmdbid-123]` needs `-LiteralPath`.

### The automatic route: Seerr, Radarr, Sonarr, qBittorrent

The automatic route is the usual \*arr setup, all in Docker:

- **Seerr** is the request page. Requests need my approval. After approval, Seerr only adds the title to Radarr or Sonarr and does not start a search, because I want to choose the release myself.
- **Radarr** (films) and **Sonarr** (shows) search the indexers, send the release I choose to qBittorrent, and import the finished download into the library with the naming above.
- **Prowlarr** keeps the list of indexers and syncs it to Radarr and Sonarr.
- **qBittorrent** downloads. Upload is capped at 1 MiB/s, seeding stops at a ratio of 1 or after 24 hours, and executable files (`.exe`, `.bat`, `.lnk` and so on) are skipped.

Some settings that took a while to get right:

> **Pitfall:** qBittorrent's web UI returned 401 for every request through `tailscale serve`. It checks the Host header, and the port in `WEBUI_PORT` must be the same as the HTTPS port Tailscale serves it on. I use 9443 for both.
{: .pit}

- qBittorrent, Radarr and Sonarr share a private Docker network. qBittorrent skips the login for that network's subnet, so the other two can use its API without a stored password.
- All three containers mount the drives at the same paths (`/media` for E:, `/t9` for D:). A download that qBittorrent saves to `/t9/Downloads/...` is at the same path inside Radarr, so no remote path mapping is needed.

Two import problems I now check for:

> **Pitfall:** A release containing two films was imported as one. I requested the first film, the release had both, and Radarr imported the second film under the first film's name. Now I compare the runtime in Jellyfin with the runtime on TMDB after an import.
{: .pit}

> **Pitfall:** When the year in the release name doesn't match TMDB's year (1994 against 1995, for example), Radarr's manual import lists the file as "Unknown Movie". Pick the film by hand in that dialog.
{: .pit}

## The external drive

The internal drive is 1 TB. It filled up when a 105 GB download failed with "No space left on device" while another film's 71 GB download was still seeding. Since then most media goes to the Samsung T9, a 4 TB USB SSD that I had been using with my Mac, formatted as exFAT. It caused several problems, which was really driving me crazy cuz I feel mine is a pretty good SSD.

### Writes at 2 MB/s

The first time Quark downloaded straight to the T9, it saved at about 2 MB/s. Windows measured the T9's writes at 2–4 MB/s, at every block size, with or without the USB hub. Reads were fine at 350 MB/s.

I plugged it into the Mac and ran two tests. Writing to space that had never been used ran at 2–10 MB/s. Rewriting space that had just been freed ran at about 800 MB/s. That difference means the SSD thought the whole drive was full of data. It had never received a TRIM, the command that tells an SSD which blocks are free. exFAT doesn't send TRIM when files are deleted, and the drive had been used for a long time.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

### 手动：夸克网盘

有些片子在网盘分享里更好找。我先转存到自己的夸克网盘，再用笔记本上的夸克客户端下载，最后手动整理。文件按 Jellyfin 的命名习惯放，它认片子会准很多，所以我和 Radarr、Sonarr 用同一套目录结构：

```text
Movies\Farewell My Concubine (1993)\Farewell My Concubine (1993).mkv
Shows\Friends (1994)\Season 01\Friends S01E01.mkv
```

整理的时候遇到过三件事：

- 有些分享的文件夹里夹带广告图片，1–2 MB 的 PNG，文件名里带着网址。整理的时候删掉。
- 有一部片子是蓝光原盘的文件夹（`BDMV`），正片是一个 35.9 GB 的 `.m2ts` 文件。Jellyfin 能直接播，但章节和音轨语言都没了。我用 ffmpeg 的 `-c copy` 把它封装成 MKV，只复制、不重新编码，用了 104 秒。章节从原盘的播放列表（`.mpls`）里读，音轨语言从片段信息（`.clpi`）里读。ffprobe 默认看不到里面的 PGS 字幕轨，把 `-analyzeduration` 和 `-probesize` 调到 100M 才找到。
- PowerShell 会把路径里的方括号当通配符，`电影 (2020) [tmdbid-123]` 这种文件夹要用 `-LiteralPath`。

### 自动：Seerr、Radarr、Sonarr、qBittorrent

自动的这条路就是常见的 \*arr 组合，全部跑在 Docker 里：

- **Seerr** 是点播页面。每个请求要我批准；批准以后 Seerr 只把片子加进 Radarr 或 Sonarr，不会自动开始搜索，因为我想自己挑版本。
- **Radarr**（电影）和 **Sonarr**（剧集）去索引站搜索，把我挑的版本交给 qBittorrent，下载完按上面的命名规则导入影视库。
- **Prowlarr** 统一管理索引站，同步给 Radarr 和 Sonarr。
- **qBittorrent** 负责下载。上传限速 1 MiB/s，分享率到 1 或者做种满 24 小时就停，可执行文件（`.exe`、`.bat`、`.lnk` 等）不下载。

花了些时间才配对的几处：

> **坑：**通过 `tailscale serve` 访问 qBittorrent 的网页，所有请求都返回 401。它会检查 Host 头，`WEBUI_PORT` 必须和 Tailscale 对外的 HTTPS 端口一致。我两边都用 9443。
{: .pit}

- qBittorrent、Radarr、Sonarr 在同一个 Docker 内部网络里。qBittorrent 对这个网段免登录，另外两个调它的接口不用存密码。
- 三个容器挂载硬盘的路径完全一样（E 盘是 `/media`，D 盘是 `/t9`）。qBittorrent 存到 `/t9/Downloads/...` 的文件，在 Radarr 里也是同一个路径，不需要配置路径映射。

导入时遇到过两个问题，现在每次都会检查：

> **坑：**一个资源里打包了两部电影，被当成一部导入了。我要的是第一部，资源里两部都有，Radarr 把第二部用第一部的名字导了进来。现在导入以后，我会对一下 Jellyfin 里的片长和 TMDB 上的片长。
{: .pit}

> **坑：**资源名里的年份和 TMDB 不一致时（比如一个写 1994、一个写 1995），Radarr 的手动导入会显示 "Unknown Movie"。在那个对话框里手动选上对应的电影就行。
{: .pit}

## 外接硬盘

内置硬盘只有 1 TB。有一次一个 105 GB 的下载报错 "No space left on device"，因为另一部 71 GB 的片子还在做种。从那以后，影视大多放在三星 T9 上。这是一块 4 TB 的 USB 移动固态硬盘，之前一直跟着我的 Mac 用，格式是 exFAT。它带来了好几个问题，which was really driving me crazy cuz I feel mine is a pretty good SSD.

### 写入只有 2 MB/s

第一次让夸克直接下载到 T9 上，速度只有 2 MB/s 左右。在 Windows 上测 T9 的写入，不管块大小、接不接 USB 扩展坞，都是 2–4 MB/s。读取正常，350 MB/s。

我把它接到 Mac 上做了两个测试。往从没用过的空间里写，2–10 MB/s；把刚释放的空间重写一遍，800 MB/s 左右。差这么多，说明固态硬盘以为整块盘都写满了数据。它从来没收到过 TRIM，也就是告诉固态硬盘哪些块已经空出来的那个命令。exFAT 删除文件时不发 TRIM，而这块盘已经用了很久。

</div>

{% include dorm-server/t9-speed.html %}

<div class="l-en" lang="en" markdown="1">

Windows can't TRIM an exFAT volume. `Optimize-Volume -ReTrim` fails, because Windows only re-TRIMs NTFS and ReFS. Linux can, and WSL2 can attach a physical disk to its Linux VM:

```powershell
wsl --mount \\.\PHYSICALDRIVE2 --bare    # the disk number changes between plugs; check Get-Disk
wsl -d docker-desktop -e sh /mnt/host/e/homeserver/scripts/t9_trim.sh
wsl --unmount \\.\PHYSICALDRIVE2
```

The script finds the T9, sets its `provisioning_mode` to `unmap` (the T9 reports TRIM support in a way Linux doesn't pick up by default), mounts the exFAT partition and runs `fstrim`. It trimmed 2.8 TiB in 3 seconds. Afterwards writes ran at over 600 MB/s.

exFAT still doesn't TRIM on delete, so a scheduled task repeats this once a week. Before it starts, it checks that nothing is playing in Jellyfin and that the T9 is idle. Then it stops the containers that use the T9 and Jellyfin, runs a read-only `chkdsk` and gives up if the volume is dirty, releases Docker's mounts of D:, trims, and starts everything again. It takes about a minute.

> **Pitfall:** `wsl --mount` fails with `ERROR_DRIVE_LOCKED` while Docker Desktop has D: mounted for containers. The weekly script releases those mounts first.
{: .pit}

### Dropping off the USB bus once an hour

Next the T9 started to disappear for about a second, roughly once an hour. The storage logs showed the same pattern each time: a failed `START STOP UNIT` command, a bus reset, "surprise removed", and the drive coming back 1.4 seconds later. Windows was putting the drive to sleep after 30 seconds of idle ("Turn off hard disk after" on the Balanced plan), and the T9 reset when it was woken.

I set "Turn off hard disk after", USB selective suspend and PCIe link power management to 0 for the plugged-in (AC) state, and turned off "Allow the computer to turn off this device" on the USB controller and root hub. There were no drops after that.

### Docker's view of the drive going stale

Each drop had a second effect. Windows could read D: again, but containers that mount it got "Invalid argument" on every file. Docker Desktop had mounted the reconnected drive on top of the old mount, and the containers still saw the old one. `docker compose restart` failed with `mkdir /run/desktop/mnt/host/d: file exists` and left the containers stopped.

Restarting Docker Desktop would have fixed it, but that risks the hotspot crash from Part 1. What worked was mounting D: again inside the `docker-desktop` distro over the stale mount:

```sh
/sbin/mount.drvfs 'D:\' /mnt/host/d -o rw,noatime,uid=0,gid=0,metadata
```

and then recreating the containers that use the T9. A script does both, after first checking from a throwaway container that the new mount is visible.

### No hard links

On NTFS or ext4, Radarr can import a finished download as a hard link: the library entry and the seeding file are the same data on disk. exFAT has no hard links, so every import is a full copy, and a film takes twice its size until seeding stops after 24 hours. I accepted that. Reformatting the T9 as NTFS would fix it, but I'd lose easy use on the Mac.

> **Pitfall:** Deleting a file on the T9 over SSH is permanent. There's no Recycle Bin for that session on the drive, so "send to Recycle Bin" frees the space immediately.
{: .pit}

## Subtitle formats

Subtitle files come in three main formats:

- **SRT** is plain text with timestamps. Every player can show it.
- **ASS/SSA** is text with styling: fonts, colors, positions. It's common in anime.
- **PGS** is a series of images, taken from Blu-ray discs. Most Blu-ray rips come with PGS subtitles.

A few days after setting it up, I went through Jellyfin's transcode logs and found that the official app on the TV was transcoding most of what I watched. Any PGS or ASS subtitle triggered it. The app's player can't draw those formats, so Jellyfin draws them onto the video itself, and that means re-encoding the whole video. Hardware transcoding is off on my server, so the CPU did all of it with libx264.

On a 1080p episode of Frieren with ASS subtitles, the result was a slightly softer picture and slower seeking. On the first episode of Friends, a 4K Dolby Vision file with PGS subtitles and DTS-HD MA audio, Dolby Vision and HDR were converted to 8-bit SDR, the lossless audio was re-encoded to AAC, and the CPU at full load managed only about 1.3× real time.

Wholphin with MPV doesn't have this problem. MPV draws PGS and ASS itself, so Jellyfin sends the file as it is. Try the combinations below:

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

Windows 没法给 exFAT 分区做 TRIM。`Optimize-Volume -ReTrim` 会失败，因为 Windows 只给 NTFS 和 ReFS 做。Linux 可以，而 WSL2 能把一块物理硬盘直接交给它的 Linux 虚拟机：

```powershell
wsl --mount \\.\PHYSICALDRIVE2 --bare    # 每次插拔编号会变，先用 Get-Disk 查
wsl -d docker-desktop -e sh /mnt/host/e/homeserver/scripts/t9_trim.sh
wsl --unmount \\.\PHYSICALDRIVE2
```

脚本找到 T9，把它的 `provisioning_mode` 设成 `unmap`（T9 报告 TRIM 支持的方式，Linux 默认识别不出来），挂上 exFAT 分区，再跑 `fstrim`。3 秒钟 TRIM 了 2.8 TiB。之后写入速度在 600 MB/s 以上。

exFAT 删除文件还是不会 TRIM，所以我加了个计划任务，每周做一次。开始之前，它先确认 Jellyfin 没在播放、T9 没在读写；然后停掉用到 T9 的容器和 Jellyfin，跑一次只读的 `chkdsk`，分区如果是脏的就放弃；再释放 Docker 对 D 盘的挂载，做 TRIM，最后把所有东西启动回来。整个过程大约一分钟。

> **坑：**Docker Desktop 给容器挂着 D 盘的时候，`wsl --mount` 会报 `ERROR_DRIVE_LOCKED`。每周的脚本会先释放这些挂载。
{: .pit}

### 每小时从 USB 上掉一次

接下来，T9 开始大约每小时消失一秒钟。存储日志里每次都是同一个过程：一条 `START STOP UNIT` 命令失败，总线复位，“surprise removed”，1.4 秒后硬盘重新出现。原因是 Windows 在硬盘空闲 30 秒后让它休眠（平衡模式下的“在此时间后关闭硬盘”），T9 被唤醒的时候会复位。

我把插电状态下的“关闭硬盘”时间、USB 选择性暂停和 PCIe 链路电源管理都设成 0，再把 USB 控制器和根集线器上的“允许计算机关闭此设备以节约电源”关掉。之后就没再掉过。

### Docker 看到的硬盘不更新了

每次掉线还有一个后果。Windows 这边 D 盘已经能正常读了，可挂载了它的容器读每个文件都报 "Invalid argument"。Docker Desktop 把重新连上的硬盘挂在了旧挂载的上面，容器看到的还是旧的那层。`docker compose restart` 会报 `mkdir /run/desktop/mnt/host/d: file exists`，然后容器就停在那里起不来了。

重启 Docker Desktop 能解决，但有触发第 1 期那个热点崩溃的风险。有效的办法是在 `docker-desktop` 这个发行版里，把 D 盘重新挂一次，盖住旧的那层：

```sh
/sbin/mount.drvfs 'D:\' /mnt/host/d -o rw,noatime,uid=0,gid=0,metadata
```

然后重建用到 T9 的容器。我写了个脚本做这两步，中间先用一个临时容器确认新的挂载能看到。

### 没有硬链接

在 NTFS 或 ext4 上，Radarr 导入下载好的文件时可以用硬链接：影视库里的文件和做种的文件是磁盘上同一份数据。exFAT 不支持硬链接，所以每次导入都是完整复制一份，做种的 24 小时里，一部片子占两倍空间。我接受了这一点。把 T9 格式化成 NTFS 能解决，但在 Mac 上就不方便用了。

> **坑：**通过 SSH 删 T9 上的文件是彻底删除。这个会话在 T9 上没有回收站，“移到回收站”会直接释放空间。
{: .pit}

## 字幕格式

字幕文件主要有三种格式：

- **SRT**：纯文字加时间轴，所有播放器都能显示。
- **ASS/SSA**：带样式的文字，可以指定字体、颜色、位置，番剧里很常见。
- **PGS**：一张张图片，来自蓝光原盘。大部分蓝光资源带的都是 PGS 字幕。

装好几天以后，我翻了一遍 Jellyfin 的转码日志，发现电视上的官方客户端播的大部分片子都在转码，只要字幕是 PGS 或 ASS 就会触发。这个客户端的播放器画不了这两种格式，于是 Jellyfin 自己把字幕画到画面上，这就要把整个视频重新编码一遍。我的服务器没开硬件转码，全靠 CPU 用 libx264 来压。

一集 1080p、ASS 字幕的《葬送的芙莉莲》，结果是画面略软一点，拖进度条慢一点。《老友记》第 1 集是 4K 杜比视界、PGS 字幕、DTS-HD MA 音轨：杜比视界和 HDR 被转成了 8 位 SDR，无损音轨被压成了 AAC，CPU 满负荷也只有 1.3 倍速左右。

Wholphin 加 MPV 没有这个问题。MPV 自己就能画 PGS 和 ASS，Jellyfin 直接把原文件传过去就行。可以在下面试试不同的组合：

</div>

{% include dorm-server/subpick.html %}

<div class="l-en" lang="en" markdown="1">

So Wholphin with MPV is now the default on the TV. I switch to ExoPlayer only when a film has Dolby Vision or Atmos and its subtitles are SRT, because MPV plays Dolby Vision (profile 8) as plain HDR10 and drops Atmos's height channels.

## Finding Chinese subtitles: Bazarr

Many files have no Chinese subtitles at all, or only image-based ones. [Bazarr](https://www.bazarr.media/) fills that in. It reads the film and episode lists from Radarr and Sonarr, searches several subtitle sources, saves the best match next to the video as `Title (Year).zh.srt`, and tells Jellyfin to refresh. Its settings:

- **Language profile:** Chinese, Simplified or Traditional.
- **Embedded subtitles:** PGS, VobSub and ASS tracks inside the file don't count as "already has Chinese", so Bazarr still fetches an SRT that every player can show.
- **Minimum score:** 80 for episodes (the default is 90). With 90, almost nothing matched: the best candidates for my shows scored 86–87.
- **Sync:** on. After downloading, Bazarr aligns the subtitle to the audio track.

Automatic picks still go wrong. These are the cases I've run into:

- **Traditional labeled as Simplified.** The first four films all got subtitles tagged as Simplified Chinese that were actually Traditional. I now check the characters, not the label.
- **The wrong film.** A subtitle for the second film of a series had been uploaded under the first film, and Bazarr gave it to the first film.
- **Half a film.** Subtitles split into two parts (CD1 and CD2) can score highest, but each covers only half the film. If the last subtitle line is far from the end of the film, it's one of these.
- **Encodings.** Older Chinese subtitles are often in GB18030 (Simplified) or Big5 (Traditional). I convert them to UTF-8 so that every player reads them correctly.
- **Download limits.** One source allows 20 downloads a day, and Bazarr's own searches can use them up. After that, manual downloads fail without a clear error. Another source needed a paid captcha-solving key, so I removed it.
- **Slow sync on large files.** Syncing a subtitle against a 70–80 GB remux on the T9 takes over 10 minutes.

> **Pitfall:** After Bazarr saved a new `.srt` next to a film on the T9, Jellyfin didn't show it, even though it was watching that folder. Restarting the Jellyfin service made it appear.
{: .pit}

## Next

Part 3 covers the other two things this laptop does: streaming its games to the TV, and a pet cam built from an old phone.

</div>
<div class="l-zh" lang="zh-CN" markdown="1">

所以现在电视上默认用 Wholphin 加 MPV。只有片子带杜比视界或全景声、而且字幕是 SRT 的时候，我才切到 ExoPlayer：MPV 会把杜比视界（Profile 8）当成普通 HDR10 来播，全景声的顶部声道也会丢掉。

## 找中文字幕：Bazarr

很多片子没有中文字幕，或者只有图片格式的。[Bazarr](https://www.bazarr.media/) 负责补上。它从 Radarr 和 Sonarr 读电影和剧集列表，去几个字幕源搜索，把最匹配的一份存到视频旁边，命名成 `片名 (年份).zh.srt`，再通知 Jellyfin 刷新。它的设置：

- **语言：**中文，简体或繁体都行。
- **内嵌字幕：**文件里自带的 PGS、VobSub、ASS 字幕轨不算“已经有中文”，这样 Bazarr 还是会去找一份所有播放器都能显示的 SRT。
- **最低分数：**剧集设成 80（默认是 90）。设 90 的时候几乎什么都匹配不上，我这几部剧最好的候选也只有 86–87 分。
- **同步：**打开。下载以后，Bazarr 会按音轨对齐字幕的时间轴。

自动挑的字幕还是会出错。我遇到过这些情况：

- **繁体标成了简体。**最开始的四部电影，拿到的字幕都标着简体中文，实际是繁体。现在我看字，不看标签。
- **字幕是另一部片子的。**一份第二部的字幕被传到了第一部名下，Bazarr 就把它给了第一部。
- **只有半部。**分成上下两段（CD1、CD2）的字幕可能分数最高，可每一份只覆盖半部电影。如果最后一句字幕离片尾还很远，多半就是这种。
- **编码。**老一些的中文字幕常用 GB18030（简体）或 Big5（繁体），我统一转成 UTF-8，保证每个播放器都能正确显示。
- **下载次数。**有一个字幕源每天只能下 20 次，Bazarr 自己搜索就可能用完，之后手动下载会失败，也没有明确的报错。另一个字幕源要付费的验证码识别服务，我就把它去掉了。
- **大文件同步很慢。**T9 上一个 70–80 GB 的原盘，同步一次字幕要 10 分钟以上。

> **坑：**Bazarr 在 T9 上给电影存了新的 `.srt`，Jellyfin 明明在监视那个文件夹，却没显示出来。重启 Jellyfin 服务以后才出现。
{: .pit}

## 下一期

第 3 期讲这台笔记本的另外两个用途：把游戏串流到电视上，和用旧手机做的宠物监控。

</div>
