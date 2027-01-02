---
slug: is-blood-really-faster-than-rust
type: how-to-guide
title: "Is Blood really 10× faster than Rust?"
seo_title: "Is Blood really 10× faster than Rust?"
og_line: What beat Blood?
meta_description: I tested Blood against Rust in a browser, a photo editor and a search tool to see which speedups came from the language and which came from the code.
og_image: https://www.agent-native.com/videos/blood/share.png
published: 2026-12-31
updated: 2026-12-31
author:
  name: Steve Sewell
  url: https://github.com/SteveSewell
images: []
faqs: []
---

![On one photo operation, Blood beat Rust. What produced the shortest time?](/videos/blood/hero-wide.png "Chart")

I keep seeing wild claims about [Blood](https://blood-lang.org/), the new programming language from the people behind OpenCode.

A team built a browser in Blood and reported [up to **10× the speed of Chromium**](https://github.com/context-dot-dev/blood-browser/blob/v0.1.14/docs/BENCHMARKS.md#our-own-test-pages).

Richard Artoul had an agent port a Rust library to Blood in 13 minutes. He called the speedup [“black magic”](https://x.com/richardartoul/status/2135483518574575847).

I was a little skeptical. If I give a coding agent an afternoon to speed up my Rust app, should I really ask it to rewrite the whole thing in Blood?

## So, that 10× faster browser

That 10× figure came from buying two books on [this tiny demo checkout page](https://github.com/context-dot-dev/blood-browser/blob/v0.1.14/bench/cart.html). This is the entire store.

[![Two clicks on Add to cart, then checkout for $24.](/videos/blood/clip-1.jpg)](/videos/blood/clip-1.mp4 "autoplay")

The creators of Blood Browser say it’s [designed for agents](https://github.com/context-dot-dev/blood-browser/blob/v0.1.14/docs/ARCHITECTURE.md). If your agent just needs the total on a receipt, why decode every image and paint the whole page? That’s a pretty cool idea.

The thing is, you could make that same choice in Rust. The more I dug in, the more this looked like a browser optimized for agents that happens to be written in Blood, rather than a browser that’s fast because it’s written in Blood.

But let’s keep digging.

So, what if the page itself has real work to do?

We built a sales dashboard that uses JavaScript to add up orders and show sales by hour. Here’s what happened as we gave it more orders to process.

![Total sales by hour Shorter is faster 100k orders Blood Browser 25 ms Chromium 123 ms 1M orders Blood Browser 169 ms Chromium 133 ms 4M orders Blood Browser 647 ms Chromium 144 ms](/videos/blood/js-wide.png "Chart")

By a million orders, Chromium was ahead. By four million, the gap was hard to miss. We could see Chromium compiling the JavaScript into optimized machine code while Blood Browser was interpreting it.

In a separate test, we had both browsers visit everything from Wikipedia and GitHub to diagrams.net and VS Code. Blood Browser usually had a slight edge on the first visit. When we went back, Chromium generally won by a wider margin.

![Time to finish on live sites Shorter is faster First visit Return visit Wikipedia Blood Browser 1.54 s 1.77 s Chromium 1.57 s 1.22 s GitHub Blood Browser 1.14 s 1.10 s Chromium 1.19 s 0.92 s diagrams.net Blood Browser 2.88 s 2.83 s Chromium 2.88 s 2.18 s VS Code Blood Browser 2.60 s 3.02 s Chromium 2.92 s 2.28 s](/videos/blood/visits-wide.png "Chart")

We also ran into bugs with Blood Browser. In VS Code for the web, we tried to find a function in [10k lines of TypeScript](https://github.com/microsoft/TypeScript/blob/v5.9.3/src/compiler/parser.ts#L8145). Chromium found it every time. Blood Browser hit its page memory limit twice and timed out once.

[![In VS Code’s TypeScript mode, Chromium steps through three matches for parseClassDeclaration and highlights the definition on line 8,145. Blood Browser’s last captured frame shows line 1,240. Its driver logged “Page memory limit exceeded.”](/videos/blood/clip-2.jpg)](/videos/blood/clip-2.mp4 "autoplay")

We switched VS Code to **Plain Text** and searched the same file again. This time Blood Browser worked, and the two browsers were practically tied.

[![Find a definition in VS Code in Plain Text mode.](/videos/blood/clip-3.jpg)](/videos/blood/clip-3.mp4 "autoplay")

## Rust, Blood or Rattle?

Let’s bring in Anthropic’s new [Rattle programming language](https://github.com/anthropics/rattle) and try something I’d love to make faster.

[PhotoCraft](https://www.agent-native.com/apps/store/photocraft/) is a Photoshop clone written in Rust. When I exported the same image in both apps on an M4 Mac mini, PhotoCraft took more than three times as long.

![Export a PNG Shorter is faster Photoshop 0.59 s PhotoCraft 2.01 s](/videos/blood/ps-wide.png "Chart")

How much faster could we make PhotoCraft without changing languages? I asked an agent to optimize the Rust code. Watch what happened in Chrome when I resized the same 44-megapixel photo. **The resize went from 2.29 seconds to 1.06 seconds.**

[![Original PhotoCraft and the optimized Rust version resizing a photograph.](/videos/blood/clip-4.jpg)](/videos/blood/clip-4.mp4 "autoplay")

Could a rewrite beat that optimized Rust code? I asked agents to build two prototypes, one in Blood and one in Rattle.

For this comparison, we ran all three versions on Linux and added up the time for **three steps: open the Photoshop file, export a PNG and resize the photo.**

![Open, export and resize · Shorter is faster Rust · original 2.026 s Rust · optimized 1.739 s Blood · first 4.348 s Blood · optimized 1.718 s Rattle · first 3.949 s Rattle · optimized 1.738 s](/videos/blood/native-normal-wide.png "Total time")
![Resize only · Optimized versions on Linux Rust 441 ms Blood 648 ms Rattle 602 ms](/videos/blood/native-resize-wide.png "Resize only")
![Estimated cost · Lower is better Blood First pass $3.52 Optimized $5.87 Rattle First pass $4.44 Optimized $5.80](/videos/blood/native-price-wide.png "Port cost")
![Agent time · Shorter is faster Blood First pass 11m 48s Optimized 16m 53s Rattle First pass 11m 17s Optimized 13m 55s](/videos/blood/native-elapsed-wide.png "Agent time")

Each prototype took about four seconds on the first try and cost about $6 to write and optimize at API rates. After optimization, **all three finished within 21 milliseconds of each other.**

## Using Blood inside Rust

One cool thing about Blood is you can use it right alongside Rust. PhotoCraft already resizes images in Rust. Could calling Blood speed it up?

![A Rust program hands the image to Blood, which returns the resized pixels to Rust.](/videos/blood/bridge-wide.png "Chart")

To measure just the resize, we used a small Rust program that could call either version. Both used the same bicubic formula to shrink the photo by half. Then we optimized both the same way. We processed eight strips of the photo in parallel and reused rows of pixels we’d already calculated.

![Resize a 44 MP photo Shorter is faster Plain Rust 1,234.2 ms Blood 1,173.0 ms Optimized Rust 45.8 ms Blood 43.5 ms](/videos/blood/toggle-wide.png "Chart")

**Blood edged out Rust by a few percent on this Mac.** The bigger win? The optimizations made both versions about **27× as fast**.

## Which model and language combo is best?

One thing I began to wonder was how much the choice of coding model affects performance in each language.

We asked Astra 6.3, Opus 5.6 and Neon to optimize three more features in all three languages. We timed the code behind [PhotoCraft](https://www.agent-native.com/apps/store/photocraft/)’s soft brush, [FilmCraft](https://www.agent-native.com/apps/store/filmcraft/)’s feathered video mask and [SolidCraft](https://www.agent-native.com/apps/store/solidcraft/)’s 3D surface search.

![Combined time · Lower is better Astra 6.3 Rust 0.691 ms Blood 1.801 ms Rattle 1.755 ms Opus 5.6 Rust 0.562 ms Blood 1.069 ms Rattle 0.586 ms Neon Rust 0.699 ms Blood 1.530 ms Rattle 1.164 ms](/videos/blood/jobs-all-final-wide.png "All / Optimized")
![Soft brush · Lower is better Astra 6.3 Rust 0.381 ms Blood 1.055 ms Rattle 0.952 ms Opus 5.6 Rust 0.329 ms Blood 0.682 ms Rattle 0.408 ms Neon Rust 0.414 ms Blood 1.083 ms Rattle 0.775 ms](/videos/blood/jobs-photo-final-wide.png "Soft brush / Optimized")
![Video mask · Lower is better Astra 6.3 Rust 0.111 ms Blood 0.408 ms Rattle 0.466 ms Opus 5.6 Rust 0.090 ms Blood 0.282 ms Rattle 0.066 ms Neon Rust 0.086 ms Blood 0.365 ms Rattle 0.302 ms](/videos/blood/jobs-film-final-wide.png "Video mask / Optimized")
![Surface search · Lower is better Astra 6.3 Rust 0.198 ms Blood 0.337 ms Rattle 0.336 ms Opus 5.6 Rust 0.143 ms Blood 0.105 ms Rattle 0.113 ms Neon Rust 0.198 ms Blood 0.082 ms Rattle 0.086 ms](/videos/blood/jobs-cad-final-wide.png "Surface search / Optimized")
![Combined time · Lower is better Astra 6.3 Rust 4.696 ms Blood 3.748 ms Rattle 3.854 ms Opus 5.6 Rust 1.102 ms Blood 4.855 ms Rattle 3.406 ms Neon Rust 3.412 ms Blood 5.774 ms Rattle 4.103 ms](/videos/blood/jobs-all-first-wide.png "All / First try")
![Soft brush · Lower is better Astra 6.3 Rust 2.162 ms Blood 1.183 ms Rattle 1.396 ms Opus 5.6 Rust 0.403 ms Blood 2.217 ms Rattle 1.381 ms Neon Rust 0.537 ms Blood 2.229 ms Rattle 1.380 ms](/videos/blood/jobs-photo-first-wide.png "Soft brush / First try")
![Video mask · Lower is better Astra 6.3 Rust 2.183 ms Blood 2.159 ms Rattle 2.127 ms Opus 5.6 Rust 0.355 ms Blood 2.201 ms Rattle 1.678 ms Neon Rust 1.799 ms Blood 3.221 ms Rattle 2.361 ms](/videos/blood/jobs-film-first-wide.png "Video mask / First try")
![Surface search · Lower is better Astra 6.3 Rust 0.351 ms Blood 0.405 ms Rattle 0.331 ms Opus 5.6 Rust 0.343 ms Blood 0.437 ms Rattle 0.347 ms Neon Rust 1.076 ms Blood 0.323 ms Rattle 0.362 ms](/videos/blood/jobs-cad-first-wide.png "Surface search / First try")

**Every model got its fastest combined time with Rust.** The three Rust versions were close, finishing in 0.56 to 0.70 milliseconds.

## Which language costs less to write?

Rust was the fastest overall on those three tasks. So I wondered, did it also cost more to have an agent write and optimize the Rust code?

![Estimated cost · Lower is better Astra 6.3 Rust $0.76 Blood $0.67 Rattle $0.66 Opus 5.6 Rust $1.33 Blood $1.28 Rattle $1.26 Neon Rust $1.07 Blood $1.08 Rattle $1.15](/videos/blood/cost-reference-usd-wide.png "Est. cost")
![Agent time · Lower is better Astra 6.3 Rust 151 s Blood 145 s Rattle 127 s Opus 5.6 Rust 266 s Blood 252 s Rattle 251 s Neon Rust 308 s Blood 308 s Rattle 328 s](/videos/blood/cost-elapsed-s-wide.png "Agent time")
![CPU time · Lower is better Astra 6.3 Rust 0.691 ms Blood 1.802 ms Rattle 1.750 ms Opus 5.6 Rust 0.563 ms Blood 1.070 ms Rattle 0.587 ms Neon Rust 0.700 ms Blood 1.530 ms Rattle 1.164 ms](/videos/blood/cost-cpu-wide.png "CPU time")

**Astra 6.3 cost the least in every language.** For each model, the cheapest language cost 6% to 14% less than the most expensive one.

## So, is Blood faster?

Remember that mystery bar? We timed one step in blending images, the kind of work an editor like [PhotoCraft](https://www.agent-native.com/apps/store/photocraft/) does when it combines layers.

![Prepare 12.6 million pixels for blending Shorter is faster Rust 18.61 ms Blood 4.07 ms Revised Rust 3.52 ms](/videos/blood/reveal-wide.png "Chart")

**It was Rust again.** The code an agent wrote in Blood let the processor work on several pixels at once. Once we applied the same optimization to Rust, Rust was even faster.

[Blood’s website](https://blood-lang.org/) says its search tool, bgrep, beat ripgrep, a popular Rust tool, by 2.37×. We searched a 50 MB log on an M4 Max. Here’s how they compared.

![Search a 50 MB log Shorter is faster ripgrep · Rust 38.5 ms bgrep · Blood 12.7 ms](/videos/blood/search-wide.png "Chart")

So what made bgrep faster? One clever optimization in the way it searches.

Imagine searching a book for “San Francisco.” If a page doesn’t contain “San,” you can skip the whole page. With a similar shortcut, bgrep could skip **89% of the lines** in our log before running the full search.

So we added a similar shortcut to ripgrep itself and ran the same search again.

![Same search with the patch Shorter is faster ripgrep · Rust 38.5 ms bgrep · Blood 12.7 ms Patched ripgrep · Rust 18.7 ms](/videos/blood/rustsearch-wide.png "Chart")

**That one change made ripgrep twice as fast.** That closed most of the gap. I’d bet bgrep has a few other tricks up its sleeve, too.

And that “black magic” library? [JP Caparas](https://news.sulat.com/2026/12/23/blood-compiler/) had six models try the port. Two beat the original. **When he took those designs back to Rust, they were just as fast or faster on average.**

So, is Blood inherently faster than Rust? **No.** In our tests, the biggest gains came from changing how the program did the work.

But does that mean you shouldn’t use Blood? **Absolutely not.**

Blood can match Rust, and sometimes it beats it. I love that it can figure out which tests to rerun when an agent changes your code. And the team behind it is incredibly smart. I wouldn’t count Blood out. I’d just be skeptical of the speed claims.

## Try it yourself

If you want to try the faster version of PhotoCraft, I packaged the Rust changes as a mod called [Turbo](https://www.agent-native.com/apps/mods/photocraft-turbo/).

Install it from the [Agent-Native app](https://www.agent-native.com/apps/) or use the [Agent-Native CLI](https://www.agent-native.com/docs/mod-cli/).

```sh
npx an-mod@latest photocraft photocraft-turbo
```

Wait, what is Agent-Native?

Think of Agent-Native as a package manager for forks. You can pick the changes you want from other people, ask an agent to make your own, and keep them as the original app gets updates.

Try [Smooth brush](https://www.agent-native.com/apps/mods/photocraft-smooth-brush/) for rounder strokes, [Clean cutout](https://www.agent-native.com/apps/mods/photocraft-clean-cutout/) for removing backgrounds on a Mac, or my favorite, [Darkroom Layout](https://www.agent-native.com/apps/mods/photocraft-darkroom/). It gives PhotoCraft a modern look that reminds me of Pixelmator.

[![History wipe and Darkroom Layout play side by side on the PhotoCraft Store page, with illustrated Get clicks.](/videos/blood/clip-5.jpg)](/videos/blood/clip-5.mp4 "autoplay")

If you try [any of this stuff](https://www.agent-native.com/apps/) out yourself, I’d love to hear your feedback.

> #### How we tested
>
> > #### Browsers and recordings
> >
> > The checkout is a replay of the authors’ two-book demo. Their WebDriver clock included launching Chromium while Blood Browser was already running. Even after setup, the checkout took 13.9 ms versus 100.2 ms.
> >
> > Our dashboard always draws 24 bars. Only the number of orders changes. We measured launch through screenshot and exit. The live-site chart uses median time to complete a task, including a short edit in VS Code, on first and return visits. We used Blood Browser 0.1.14 and Chromium Headless Shell 159.
> >
> > The separate VS Code films use Chromium 156. We searched the same TypeScript file three times in each mode. The yellow warning quotes the automation log and appears when the last captured frame holds. Plain Text worked in all six runs. The Store video illustrates Get clicks on the two-column web listing.
>
> > #### PhotoCraft and Photoshop
> >
> > We timed five PNG exports per app on an M4 Mac mini using a two-layer pattern. We used the last file write for both apps. We chose that endpoint after inspecting the logs. Photoshop’s script returned later, at 1.15 seconds.
> >
> > The three-language chart uses a 44 MP photograph on Linux. The ports only implement the three operations. Both skip undo and produce larger PNGs. Original Rust and the optimized versions ran together for eight rounds. Each first port ran in a separate six-round comparison. Costs cover work through the optimized source. The Chrome clip shows a separate resize.
>
> > #### Matched resize
> >
> > One Rust program on an M4 Max called either Rust or Blood to halve two opaque layers using the same bicubic filter. The plain versions used one worker. Both optimized versions processed four color channels together, reused rows and split the work across eight workers. All four bars use the same scale and start at zero.
> >
> > We timed the resize in memory, excluding the editor and file access. We checked every output against PhotoCraft. The chart shows medians of 12 balanced rounds after warmup. In a second run Blood took 3.4% less time plain and 2.1% less optimized.
>
> > #### Agent tasks and pricing
> >
> > The data files use A for Astra 6.3, B for Opus 5.6 and C for Neon. Each model wrote and optimized three operations in each language. We compared the output byte for byte, then timed each operation on one core in 13 rounds. All adds one median per operation. Rattle ran with proofs off. The estimates use API rates for both prompts across the three jobs, with one-hour cache writes for Opus 5.6. Agent time measures elapsed time to produce the code. CPU time measures the work of running it.
>
> > #### Blending and search
> >
> > The mystery bars show 30 trials per version of a pixel operation in isolation. The revised Rust helper lets the compiler process several pixels together.
> >
> > We timed the same search on an M4 Max for 24 shuffled rounds. The chart compares ripgrep 16 and bgrep 0.1.9 compiled locally. The packaged bgrep took 55.3 ms on this log. The ripgrep patch handles a narrow family of patterns including this query. All outputs matched. We also repeated the test with a clean build.
>
> Photo by [Romain Guy](https://commons.wikimedia.org/wiki/File:Defender_-_Flickr_-_romainguy.jpg), cropped and resized.
>
> [Download the measurements ↓](/videos/blood/measurements.zip)
