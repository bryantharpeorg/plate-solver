# Security

This software moves a heavy telescope and can open network ports.
[Safety and security](docs/safety-and-security.md) says plainly what protects you and what does
not, including what is exposed when the console listens on a network.

## Reporting a problem

If you find a safety or security problem, please open an issue on GitHub. If it is serious
enough that you'd rather not post the details publicly, say so in the issue, without the
details, and the maintainer will arrange a private channel.

## What counts

- Anything that lets a device move the mount without the console token, or that keeps Stop
  from stopping it.
- The console's pairing and token handling, and the token between the console and the scope
  node.
- A crafted image, FITS file or request that crashes or hangs the console or the scope node.
- A secret or private detail committed to the repository.

## What to expect

This is one person's project. There are no releases yet, so `main` is the only supported
version, and fixes land there.
