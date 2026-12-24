# Desktop's own steps for a FigCraft edition: pinned source and fonts, its Rust, Trunk and flags.
set -euo pipefail
mods="$1"; order="$2"; out="$3"
cd "$RUNNER_TEMP"
fetch() { git init -q "$1"; git -C "$1" fetch -q --depth 1 "$2" "$3"; git -C "$1" checkout -q FETCH_HEAD; }
[ -d figcraft ] || fetch figcraft https://github.com/storytold/figcraft.git 7caa0f2a188a0ce83e7d50562dfff50d81705d20
[ -d fonts ] || fetch fonts https://github.com/storytold/craft-fonts.git 24784f1552471dad877558495d2f3acfc50430c5
node "$mods/.github/tmp-figcraft-all/compose.mjs" "$4" "$RUNNER_TEMP/figcraft" "$order"
if [ ! -d tools ]; then
  mkdir tools
  get() { curl -fsSL "$1" -o t.tgz; echo "$2  t.tgz" | shasum -a 256 -c -; tar -xzf t.tgz -C tools; }
  get https://github.com/trunk-rs/trunk/releases/download/v0.22.2/trunk-aarch64-apple-darwin.tar.gz 84238ecc7def5ece23c257a392789ead196121adf4e1e7c25302a3d9c475275a
  get https://github.com/wasm-bindgen/wasm-bindgen/releases/download/0.2.129/wasm-bindgen-0.2.129-aarch64-apple-darwin.tar.gz 81d4a23d56b3c3eb8187658329116d50e0b228a93b343825fb71f70179051cd1
  rustup toolchain install 1.100.0 --profile minimal --target wasm32-unknown-unknown
fi
export PATH="$PWD/tools:$PWD/tools/wasm-bindgen-0.2.129-aarch64-apple-darwin:$PATH"
export RUSTUP_TOOLCHAIN=1.100.0 RUSTC_BOOTSTRAP=1 CI=1 TRUNK_SKIP_VERSION_CHECK=true TRUNK_BUILD_MINIFY=false
export CRAFT_FONTS_DIR="$PWD/fonts" CARGO_TARGET_DIR="$PWD/target"
export CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_RUSTFLAGS="-Ctarget-feature=+simd128 -Zlocation-detail=none"
export CARGO_PROFILE_WEB_RELEASE_LTO=false CARGO_PROFILE_WEB_RELEASE_CODEGEN_UNITS=16 CARGO_PROFILE_WEB_RELEASE_OPT_LEVEL=1 CARGO_PROFILE_WEB_RELEASE_INCREMENTAL=true
cd figcraft/apps/figcraft-web
trunk build --dist "$out" --public-url ./ --filehash=true --no-sri=true --locked
grep -q 'id="figcraft_canvas"' "$out/index.html"
