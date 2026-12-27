---
title: "Image Proxy"
date: 2026-12-20
summary: "A Cloudflare Worker, written in Rust, that rounds, resizes, and converts any image you can point a URL at."
tags: [rust]
sourceUrl: "https://github.com/lukehollenback/image-proxy"
sourceName: "GitHub"
---

Rust is supposedly [a very good language to let agents develop in](https://ai.engineer/talks/why-rust-is-the-ideal-language-for-vibe-coding). Not because it's simple (it isn't), but because the compiler is strict and specific, so an agent finds out right away when it got something wrong. On top of that, it's [memory safe](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) without a garbage collector, and [about as fast as C++](https://benchmarksgame-team.pages.debian.net/benchmarksgame/fastest/rust-gpp.html).

I needed a simple way to add some aesthetic styling to images where I could not attach CSS and where I did not want to maintain my own uploaded render of the image separate from its source. The most obvious place is the [readme on my GitHub profile](https://github.com/lukehollenback), which is maintained by my agents, who pick a featured project each week and find relevant art for it — and I wanted that art to have a border radius.

So I built Image Proxy in Rust, using my own [Claude Plugins](https://github.com/lukehollenback/claude-plugins) to support [spec-driven development](https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html). The microservice takes parameters and an image source URL via its own GET endpoint, fetches and processes the image, caches it using Cloudflare's API, and returns it. To keep memory usage low, it streams PNGs a row at a time and decodes big JPEGs straight to a smaller size. It can add styling to any PNG, JPEG, WebP, or still GIF you can fetch via a URL — markdown/readme files, websites, and so on.

Cloudflare Workers have some tight constraints, especially on the free plan. Two things stand out → they [have limited compute time](https://developers.cloudflare.com/workers/platform/limits/#cpu-time) (10 ms of CPU per request on the free plan), and they [have a 128 MB memory limit](https://developers.cloudflare.com/workers/platform/limits/#memory). I've been running Image Proxy on the free plan for as long as it's been out, without issues. Memory is the constraint I designed around the most, and [all but the largest images fit](https://github.com/lukehollenback/image-proxy#big-images).

Just like we did before agents were writing our code, I made sure that [Image Proxy meets a high bar of quality and security metrics](https://github.com/lukehollenback/image-proxy#quality-grades).

I have Image Proxy deployed for my own use, but have the allowed sources tightly configured. You can [deploy your own](https://github.com/lukehollenback/image-proxy#deploy-your-own) pretty easily.
