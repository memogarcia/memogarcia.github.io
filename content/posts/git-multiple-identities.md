---
title: "Separate Git identities and GPG keys for work and personal projects"
date: 2022-03-04T02:03:30+01:00
draft: false
---

I keep personal repositories in `~/src/personal/` and work repositories in `~/src/work/`. I want Git to pick the right author when I change folders.

## SSH keys for each host

* Generate your SSH keys as per your git provider documentation.
* Add each public key to its provider's account.
* In your `~/.ssh/config`, set the key for each host.

``` bash
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/github_private_key
  IdentitiesOnly=yes
Host gitlab.com
  Hostname gitlab.com
  User git
  IdentityFile ~/.ssh/gitlab_private_key
  IdentitiesOnly=yes
```

## Git identity by folder

Conditional includes require Git 2.13 or later.

The idea here is to use a different git user name and email depending on the folder you are in.

* In your `~/.gitconfig`, **remove** the `[user]` block and add the following (adapt these paths to your folders) :

``` bash
[includeIf "gitdir:~/src/personal/"]
  path = .gitconfig-personal
[includeIf "gitdir:~/src/work/"]
  path = .gitconfig-work
```
* In your `~/.gitconfig-personal`, add your personal identity:

``` bash
[user]
  email = user.personal@email.com
  name = personal_username
```

* In your `~/.gitconfig-work`, add your work identity:

``` bash
[user]
  email = user.professional@company.com
  name = professional_username
```

## Setup a GPG key

If you need to add a GPG key and bind it to a user to sign your commits, you can do so like this:

You should have GPG installed and configured like the [GPG suite](https://gpgtools.org/)

* Add the GPG key ID to your `~/.gitconfig-{PROFILE}` config and enable commit signing:

```bash
[user]
  email = your.mail@domain.com
  name = Your NAME
  signingkey = SIGNING_KEY_ID
[commit]
  gpgsign = true
```

* Make sure to register the right GPG binary in your `~/.gitconfig`:

```bash
[gpg]
  program = /path/to/gpg
```

## Test your setup

Run the checks inside two existing repositories. Replace `demo` and `service` with their actual folder names.

```sh
git -C "$HOME/src/personal/demo" config --show-origin --get user.email
git -C "$HOME/src/work/service" config --show-origin --get user.email
```

The first line should point to `.gitconfig-personal` and the second to `.gitconfig-work`. Repeat with `user.name` and, if you sign commits, `user.signingkey`.

## Exporting Public GPG key

    gpg --list-keys
    gpg --armor --export {KEY-ID}


## References

* [Generating a new GPG key](https://docs.github.com/en/authentication/managing-commit-signature-verification/generating-a-new-gpg-key)
* [Telling Git about your signing key](https://docs.github.com/en/authentication/managing-commit-signature-verification/telling-git-about-your-signing-key)
