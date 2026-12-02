# Setting up the server

How the production server was set up in slice 1, step 7D (steps 3 and 4, on 2026-12-02), and the reasoning behind each step. It's a learning record, written as it happened. The procedures you'll repeat later (deploy, update, restore) belong in the runbook, step 7D.7. Why this host was chosen is in the [slice spec](../slices/01-time-questions.md), 7B and decision D8.

Placeholders: `<you>` is your username on the server, `<server-ip>` its IPv4 address.

## Why run your own server

A managed platform such as Heroku or Render patches the machine, restarts crashed apps and backs up the database for you. On a bare server those jobs are yours. That's the point here: learning to run one (D8). The code and the Docker setup are the same either way. The difference is the work around them: once at setup, then about 30 minutes a month.

## What it protects against

Any machine with a public IP address is found by automated scanners within minutes. From then on, bots try to log in over SSH around the clock with common usernames and passwords, and they probe for known holes in outdated software.

The server will hold the production bot's Telegram token, the Scaleway API key, and users' messages and trips, which are personal data under GDPR. Whoever breaks in gets all of that, plus a machine to send spam or mine crypto at your expense.

Each step closes one way in:

| Layer                         | Without it                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------ |
| Firewall (SSH only)           | Anything that listens on a port, such as a database, is open to the internet   |
| Your own user, no root login  | One typo as root can break the system, and attackers know `root` always exists |
| SSH keys only                 | Bots can keep guessing passwords until one works                               |
| Automatic security updates    | Published holes stay open until someone logs in and patches them               |
| Automatic reboots when needed | Kernel patches are installed but not running                                   |

## 1. The server

A Hetzner Cloud **CAX11**: 2 Arm vCPUs, 4 GB RAM, 40 GB disk, in Helsinki, running Ubuntu 26.04 LTS.

- **Shared rather than dedicated vCPUs.** Shared cores are cheap, and the bot spends nearly all its time waiting on the network, for Telegram and for the model, which runs on Scaleway's GPUs. Its own CPU work per message takes milliseconds.
- **Arm rather than x86.** The x86 type (CX23) was sold out. Arm turned out to be a good fit anyway: an Apple-silicon Mac is Arm too, so the server runs the same image builds that were tried locally. Node, Postgres, Docker and Ubuntu all support it.
- **Helsinki.** It's in the EU, so it changes nothing for privacy. The extra distance to Paris is a few tens of milliseconds, invisible next to the model's seconds.
- **Ubuntu LTS.** A long-term-support release gets security updates for years without a major upgrade, and Docker supports it.
- **Hetzner's backups: on.** Hetzner keeps 7 daily copies of the whole server for about 20% of its price. They're a safety net for rebuilding the machine, not database backups, which get their own off-server copies in step 7D.6.

**Billing** is by the hour, capped at the monthly price, so running it all month costs the monthly figure. A server that is powered off is still billed, because its resources stay reserved. Only deleting it stops the billing. Hourly billing makes practice cheap: you can create a server, break it and delete it for a few cents.

**Other projects can share it.** Docker Compose keeps projects apart: each gets its own containers, network and volumes, as long as each has its own project name. They do share fate (one reboot or full disk hits all of them) and risk (a compromised website sits on the same machine as the bot's data). A public website also needs ports 80 and 443 open and a reverse proxy such as Caddy for HTTPS. Personal projects without a public website add little risk. A project with real users, or with other people's data, deserves its own server.

## 2. SSH keys

An SSH key comes in two halves, in `~/.ssh/` on your Mac:

- **The public half** (`id_ed25519.pub`) goes to the server and to GitHub. It can only check that you hold the private half, so sharing it is safe. GitHub even publishes it, at `github.com/<username>.keys`.
- **The private half** (`id_ed25519`) never leaves the Mac. Whoever has it can get into everything that trusts it.

Using the same key for GitHub and the server is the normal practice: one key per device. Separate keys per service help less than they sound, because they'd all sit in the same folder on the same laptop. What protects the private key is a passphrase (`ssh-keygen -p -f ~/.ssh/id_ed25519` adds one, and macOS can keep it in the Keychain) and disk encryption (FileVault).

The first login asks you to confirm the server's fingerprint. SSH stores it in `~/.ssh/known_hosts` and warns you if a different machine ever answers at that address.

## 3. The firewall

A Hetzner **Cloud Firewall**, attached when the server was created. It runs in Hetzner's network, in front of the server, so traffic it blocks never reaches the machine.

- **Inbound: TCP 22 (SSH) only.** The bot needs no open port: with long polling it only makes outgoing connections, to Telegram and Scaleway. SSH is open to every address rather than only yours, because your IP changes as you travel. With key-only login (step 6 below), the bots that knock on it can't get in.
- **Outbound: no rules,** which Hetzner treats as "allow all". The bot needs that to reach Telegram, Scaleway and the backup storage.

**The Docker trap.** Docker's install page warns that ports Docker publishes bypass Ubuntu's own firewall (`ufw`). That doesn't affect us, for two reasons: Hetzner's firewall sits outside the machine, where Docker can't change it, and Postgres is published on the loopback address only (`127.0.0.1:5433`). You reach it through an SSH tunnel.

## 4. Updates first

The image Hetzner installs is a few weeks old, so the first job is to bring it up to date. As root:

```sh
apt update && apt full-upgrade -y
[ -f /var/run/reboot-required ] && echo "reboot needed" || echo "no reboot needed"
```

`apt` is Ubuntu's package manager, like npm for the whole operating system. `apt update` refreshes the list of available versions, and `full-upgrade` installs them. When an update needs a restart, it creates the file `/var/run/reboot-required`.

## 5. Your own user, with sudo

Working as root means every command can change anything, with no "are you sure". The usual practice is a personal user for everyday work, and `sudo` for the occasional admin command. `sudo` asks for your password and runs that one command as root.

As root:

```sh
adduser <you>                  # the password is for sudo only, never for logging in
usermod -aG sudo <you>         # members of the sudo group may use sudo
mkdir -p /home/<you>/.ssh
cp /root/.ssh/authorized_keys /home/<you>/.ssh/
chown -R <you>:<you> /home/<you>/.ssh
chmod 700 /home/<you>/.ssh && chmod 600 /home/<you>/.ssh/authorized_keys
```

- **`authorized_keys`** lists the public keys allowed to log in as that user. Copying root's list gives your Mac's key to the new user.
- **`chown -R user:group path`** changes the owner of a folder and everything in it. The colon separates the user from the group, and `adduser` creates a group with the user's name. Writing `<you>/<you>` with a slash fails with `invalid user`.
- **Why the ownership matters:** `mkdir` and `cp` ran as root, so root owned the files. SSH refuses keys in files that don't belong to the user logging in, or that other users can write to. It's a safety check, so nobody can slip a key into your list.
- **`chmod 700` / `600`:** only the owner may read or write them.

Test from a new Terminal window, with the root session still open: `ssh <you>@<server-ip>`, then `sudo whoami` should print `root`.

## 6. SSH: keys only, no root

Three settings, in a file of their own:

```
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
```

They're written to `/etc/ssh/sshd_config.d/10-hardening.conf`, a **drop-in**: rather than editing the main config file, you add a small file to a folder the program reads. Your change stays separate and easy to remove, and a system update can replace the main file without losing it.

**Order matters, and each program has its own rule.** SSH reads the drop-ins in name order and keeps the **first** value it sees for each setting. The provider may have put its own file there (often `50-cloud-init.conf`), so the name starts with `10-` to win. apt's settings work the other way round (step 7).

**Check before applying, keep a way back:**

```sh
sudo sshd -t      # syntax check: prints nothing if the files are valid
sudo sshd -T | grep -Ei '^(permitrootlogin|passwordauthentication|kbdinteractiveauthentication) '
sudo systemctl reload ssh
```

`sshd -T` prints the settings SSH will actually use, after reading every file. Reloading doesn't disconnect existing sessions, so an open session is your way back if new logins fail. To undo the change: `rm /etc/ssh/sshd_config.d/10-hardening.conf && systemctl reload ssh`.

**Tests,** from a new Terminal window on the Mac:

| Command                                            | Expected                                                       |
| -------------------------------------------------- | -------------------------------------------------------------- |
| `ssh <you>@<server-ip>`                            | Logs in, with no password                                      |
| `ssh root@<server-ip>`                             | `Permission denied (publickey)`                                |
| `ssh -o PubkeyAuthentication=no <you>@<server-ip>` | `Permission denied (publickey)`, without asking for a password |

The last one tries a password instead of the key, and proves passwords are off.

## 7. Automatic updates and reboots

Ubuntu's `unattended-upgrades` installs security patches by itself, once a day, a bit like Dependabot for the operating system. Ubuntu's server image had it on already:

```sh
cat /etc/apt/apt.conf.d/20auto-upgrades        # both lines end in "1";
systemctl list-timers 'apt-daily*'
```

Two systemd **timers** run it, systemd's version of cron jobs: `apt-daily` refreshes the package lists, and `apt-daily-upgrade` installs the updates. Their start times vary a little, so that not every server in the world hits Ubuntu's mirrors at once.

**Reboots.** Most patches take effect once installed, but a new kernel only runs after a restart. By default Ubuntu only leaves the `reboot-required` note, and a server you rarely log into would run an old kernel for months. So the server now restarts at 04:00 UTC, only when an update needs it, in `/etc/apt/apt.conf.d/52auto-reboot`:

```
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
```

For apt, the **last** value read wins, and the files are read in name order, so `52…` overrides Ubuntu's `50unattended-upgrades`. `apt-config dump | grep -i automatic-reboot` shows the values apt actually uses.

A restart costs the bot about a minute. Telegram keeps undelivered messages for up to 24 hours, and the bot picks them up once it's back. Docker starts on boot, and `restart: unless-stopped` in `compose.prod.yml` brings the containers back up.

## 8. Docker

Installed from **Docker's own apt repository**, as Docker's install page describes for Ubuntu 26.04. Ubuntu's own registry doesn't carry Docker's current packages. An **apt repository** is like adding a private npm registry. It comes with Docker's **signing key**, which plays the role of a lockfile's integrity hashes: apt refuses any package from that registry that Docker didn't sign.

The repository is described in `/etc/apt/sources.list.d/docker.sources`. In that format, a blank line separates two entries, like paragraphs. Blank lines that slipped in while pasting split one entry in two, and apt failed with `Malformed entry 1 … (Suite)`. `cat -A` shows the hidden characters: `$` marks each line end, and `^M` would be a Windows-style carriage return.

Then:

```sh
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo docker run hello-world
sudo docker compose version
```

- **`sudo docker`, not the `docker` group.** Docker's post-install page suggests adding your user to a `docker` group to skip `sudo`. The same page warns that the group "grants root-level privileges", which in practice means root without a password. With `sudo`, admin actions keep asking for the password.
- **Docker isn't updated automatically.** `unattended-upgrades` only covers Ubuntu's own packages. Docker updates come with `sudo apt update && sudo apt upgrade`, as part of the monthly check.

## Shell tools you met

- **Heredoc** (`<<'EOF'` … `EOF`): types a file's contents inline. The shell collects the lines until `EOF` and sends them to the command as input, like piping text into it. With quotes (`'EOF'`), the text is taken literally. Without them, the shell fills in `$(…)` and `$VAR` first, which is how the Docker source file got `resolute` and `arm64`.
- **`sudo tee <file>`**: writes its input to the file and echoes it to the screen, so you see what was written. `sudo echo … > file` doesn't work for root-owned files: the `>` redirect is done by your own shell, not by `sudo`.
- **Pasting can add invisible characters,** such as extra line breaks. Most config files ignore blank lines, but some formats don't. Where they matter, check with `cat -A`, or use a one-line command.

## The habit behind every step

1. **Change one thing at a time.**
2. **Ask the program what it will actually use,** rather than trusting the file you wrote: `sshd -T`, `apt-config dump`, `cat -A`.
3. **Keep a way back** before anything that could lock you out: an open session, and the command that undoes the change.
4. **Test from the outside,** the way a user or an attacker would: a fresh login, a refused root login.

## What's next

Step 7D.5 clones the repo onto the server and starts the bot with `compose.prod.yml`. Step 7D.6 adds encrypted nightly database backups to a Hetzner Storage Box, with a test restore. Step 7D.7 turns the repeatable parts of this file into `docs/runbook.md`.
