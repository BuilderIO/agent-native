#!/usr/bin/env bash
# Build only on a disposable worker without signing or publishing permissions.
set -euo pipefail
# Match Cargo.lock and Trunk's release optimizer for the pinned editors.
bindgen_version=0.2.129
bindgen_sha=82d12bb940e2d4e72e0d5605387fc1b8ca179044e012b620f0ce4e7440e8320e
binaryen=version_131
binaryen_sha=b5bf1f0eaf17c63ee588ff7a5954dc8f6ce2c26989051c66f24dfe9ece3e46db
trunk_version=
case "$1" in
  designcraft|cadcraft)
    trunk_version=0.22.2
    trunk_sha=26fca8a9952e46cd7d8b8b9a2e2c1786c090fc14b8e10b6678ab4d0f9f1a385f
    fonts=b076417b5880bd4154bd22f00695b1d28c6bea83
    if [[ "$1" == designcraft ]]; then
      rev=d1cedf0989c950dabd1204e6e343b40510f42feb
      version=0.22.0
    else
      rev=8c0f7658a3cadea9c9b303bd1cc80b5108328bc6
      version=0.21.0
    fi
    ;;
  gridcraft)
    trunk_version=0.22.2
    trunk_sha=26fca8a9952e46cd7d8b8b9a2e2c1786c090fc14b8e10b6678ab4d0f9f1a385f
    rev=fc9fd456b70041e7beced6d295085b83349c3ea3
    fonts=b076417b5880bd4154bd22f00695b1d28c6bea83
    ;;
  deckcraft)
    trunk_version=0.22.2
    trunk_sha=26fca8a9952e46cd7d8b8b9a2e2c1786c090fc14b8e10b6678ab4d0f9f1a385f
    rev=99f845c691382f9d6e38d224cd19b617ac49096d
    fonts=37827adc41fd165f9a9234ac40f94dbad353aa69
    ;;
  wordcraft)
    trunk_version=0.22.2
    trunk_sha=26fca8a9952e46cd7d8b8b9a2e2c1786c090fc14b8e10b6678ab4d0f9f1a385f
    rev=261c6192c03d90fe6de6ca2ccd4beae37f865159
    fonts=b076417b5880bd4154bd22f00695b1d28c6bea83
    i18n=02f5956811881daad9ea25c87501671b1e140a97
    ;;
  pdfcraft)
    trunk_version=0.22.2
    trunk_sha=26fca8a9952e46cd7d8b8b9a2e2c1786c090fc14b8e10b6678ab4d0f9f1a385f
    rev=1955e5635f37405e001a086eb00f06762d3296a7
    fonts=b076417b5880bd4154bd22f00695b1d28c6bea83
    i18n=866aff71dd63d8369eb100b9c432b5af1400c22a
    ;;
  texturecraft)
    trunk_version=0.22.2
    trunk_sha=26fca8a9952e46cd7d8b8b9a2e2c1786c090fc14b8e10b6678ab4d0f9f1a385f
    rev=ba453860ff28cca2a571b95cebbe19753a8713e5
    fonts=aced4137c022f1f587624d48e81ec77e1914a9cc
    i18n=3cb11a36a58c5eabfd3a768448b55fdf086885bf
    ;;
  figcraft)
    trunk_version=0.22.2
    trunk_sha=26fca8a9952e46cd7d8b8b9a2e2c1786c090fc14b8e10b6678ab4d0f9f1a385f
    rev=7caa0f2a188a0ce83e7d50562dfff50d81705d20
    fonts=37827adc41fd165f9a9234ac40f94dbad353aa69
    export RUSTC_BOOTSTRAP=1
    export CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_RUSTFLAGS="-Ctarget-feature=+simd128 -Zlocation-detail=none"
    ;;
  filmcraft)
    rev=b2853f13f27f3bafdaf96666f9c5f121bf98f7df
    fonts=b076417b5880bd4154bd22f00695b1d28c6bea83
    ;;
  effectcraft)
    rev=c9339144c4ed1c5fc58292273b1c2c81c6116b58
    fonts=b076417b5880bd4154bd22f00695b1d28c6bea83
    ;;
  lightcraft)
    rev=4ddea79fae78d10b3d2b86ac108a26fa9ed01581
    fonts=b076417b5880bd4154bd22f00695b1d28c6bea83
    ;;
  photocraft)
    bindgen_version=0.2.130
    bindgen_sha=9687f3bb551b9f66f37ed32a40d7913a00f7962db653054e56857bc306c3227f
    binaryen=version_123
    binaryen_sha=e959f2170af4c20c552e9de3a0253704d6a9d2766e8fdb88e4d6ac4bae9388fe
    trunk_version=0.21.14
    trunk_sha=f2b4680cd239693a646a2795e4633c625328d7b2a044fbe749fa3a2fe9e7036b
    rev=3d66f4ef4448acd3ff969884df052d4b8cacf2f7
    fonts=cc9269cd8d8258785dac603fba3122e5d2556795
    ;;
  mailcraft)
    trunk_version=0.22.2
    trunk_sha=26fca8a9952e46cd7d8b8b9a2e2c1786c090fc14b8e10b6678ab4d0f9f1a385f
    repo=UCSLabs/mailcraft
    rev=04be4d35179ec6f015729dfd952b5d5ad43f08c3
    fonts=b076417b5880bd4154bd22f00695b1d28c6bea83
    ;;
  notecraft)
    binaryen="" # data-wasm-opt="0"
    trunk_version=0.22.2
    trunk_sha=26fca8a9952e46cd7d8b8b9a2e2c1786c090fc14b8e10b6678ab4d0f9f1a385f
    repo=AlienTechSoftware/notecraft
    rev=54e9c1ff76c9c4844569d90e18003cf6104edfe5
    export CARGO_TARGET_WASM32_UNKNOWN_UNKNOWN_RUSTFLAGS="-Ctarget-feature=+simd128"
    export TRUNK_TOOLS_WASM_BINDGEN=0.2.129
    ;;
  *) exit 2 ;;
esac
app=$1
mods=$(cd "$(dirname "$0")" && pwd)
out=$PWD/apps/desktop/prod-resources/editor-defaults/$app
# Some editors embed this path. A fixed one per editor, always ten characters, keeps rebuilds byte-identical.
work=/tmp/tmp.$(printf %.10s "$app-build")
mkdir "$work" || { echo "$work already exists. Another $app build may be using it." >&2; exit 1; }
trap 'rm -rf "$work"' EXIT
install_tool() {
  local url=$1 sha=$2 member=$3
  local archive="$work/${url##*/}" tool="$work/bin/${member##*/}"
  curl -fsSL --retry 3 "$url" -o "$archive"
  echo "$sha  $archive" | sha256sum -c -
  tar -xOzf "$archive" "$member" > "$tool"
  test -s "$tool"
  chmod 755 "$tool"
}
mkdir "$work/bin"
cli=wasm-bindgen-$bindgen_version-x86_64-unknown-linux-musl
install_tool "https://github.com/wasm-bindgen/wasm-bindgen/releases/download/$bindgen_version/$cli.tar.gz" \
  "$bindgen_sha" "$cli/wasm-bindgen"
if [[ -n "$trunk_version" ]]; then
  install_tool "https://github.com/trunk-rs/trunk/releases/download/v$trunk_version/trunk-x86_64-unknown-linux-gnu.tar.gz" \
    "$trunk_sha" trunk
  if [[ -n "$binaryen" ]]; then
    install_tool "https://github.com/WebAssembly/binaryen/releases/download/$binaryen/binaryen-$binaryen-x86_64-linux.tar.gz" \
      "$binaryen_sha" "binaryen-$binaryen/bin/wasm-opt"
  fi
fi
checkout() {
  git init -q "$work/$1"
  git -C "$work/$1" fetch -q --depth=1 "https://github.com/$2.git" "$3"
  git -C "$work/$1" \
    -c filter.lfs.process= -c filter.lfs.smudge=cat -c filter.lfs.clean=cat -c filter.lfs.required=false \
    checkout -q --detach "$3"
}
checkout "$app" "${repo:-storytold/$app}" "$rev"
if [[ -n "${fonts:-}" ]]; then
  checkout craft-fonts "storytold/craft-fonts" "$fonts"
  export CRAFT_FONTS_DIR="$work/craft-fonts" CRAFT_FONTS_REQUIRED=1
fi
if [[ -n "${i18n:-}" ]]; then
  checkout craft-i18n "storytold/craft-i18n" "$i18n"
  export CRAFT_I18N_DIR="$work/craft-i18n" CRAFT_I18N_REQUIRED=1
fi
cd "$work/$app"
if [[ "$app" == gridcraft ]]; then
  # Verify the pinned v0.20.0 license before applying local patches under MIT.
  echo 'a87109bbb1ad43ca3920a5d7ff3806863b7e8470a73f4ded97a1447ac93333f5  LICENSE-MIT' | sha256sum -c -
  cargo metadata --locked --no-deps --format-version 1 |
    jq -e '.packages[] | select(.name == "gridcraft-web") | .version == "0.20.0" and .license == "MIT OR Apache-2.0"'
elif [[ "$app" == deckcraft ]]; then
  # Verify the pinned v0.20.0 license before applying local patches under MIT.
  echo '90e96fef569474cd526350e716e4b05dd32f179ca96d39d61e6b928485e35406  LICENSE-MIT' | sha256sum -c -
  cargo metadata --locked --no-deps --format-version 1 |
    jq -e '.packages[] | select(.name == "deckcraft-web") | .version == "0.20.0" and .license == "MIT OR Apache-2.0"'
elif [[ "$app" == wordcraft ]]; then
  # Verify the pinned v0.21.0 license and i18n pin before applying local patches under MIT.
  echo 'fc257de83c44ae49e4aad1cf777b886794be3ac9c8d00c010ef55935d5bbeba5  LICENSE-MIT' | sha256sum -c -
  [[ "$(tr -d '[:space:]' < craft-i18n.rev)" == "$i18n" ]]
  cargo metadata --locked --no-deps --format-version 1 |
    jq -e '.packages[] | select(.name == "wordcraft-web") | .version == "0.21.0" and .license == "MIT OR Apache-2.0"'
elif [[ "$app" == pdfcraft ]]; then
  # Verify the pinned v0.23.2 license and i18n pin before applying local patches under MIT.
  echo 'cd7032ea33b71427f188e34ffb4aee9d6868a57fd196037c5c8b2be03a2a0352  LICENSE-MIT' | sha256sum -c -
  [[ "$(tr -d '[:space:]' < craft-i18n.rev)" == "$i18n" ]]
  cargo metadata --locked --no-deps --format-version 1 |
    jq -e '.packages[] | select(.name == "pdfcraft-web") | .version == "0.23.2" and .license == "MIT OR Apache-2.0"'
elif [[ "$app" == texturecraft ]]; then
  # Verify the pinned v0.7.3 license and i18n pin before applying local patches under MIT.
  echo 'ee3cfa402cc45316f4c5710a40212db89b9e1d7a85d267d9c55300dd3725c9bb  LICENSE-MIT' | sha256sum -c -
  [[ "$(tr -d '[:space:]' < craft-i18n.rev)" == "$i18n" ]]
  cargo metadata --locked --no-deps --format-version 1 |
    jq -e '.packages[] | select(.name == "texturecraft-web") | .version == "0.7.3" and .license == "MIT OR Apache-2.0"'
elif [[ "$app" == lightcraft ]]; then
  # Verify the pinned v0.23.0 license before applying local patches under MIT.
  echo '1470a5d44a88a9d385d9530763ea411ca199670d07f561a61d54256323972b92  LICENSE-MIT' | sha256sum -c -
  cargo metadata --locked --no-deps --format-version 1 |
    jq -e '.packages[] | select(.name == "lightcraft-web") | .version == "0.23.0" and .license == "MIT OR Apache-2.0"'
elif [[ "$app" == mailcraft ]]; then
  # Verify the pinned v0.19.0 license before applying local patches under MIT.
  echo '9c7e8b3316a8abbe63353308206dfb3b4c354ec191c1f3068a0549fc61fc3a5e  LICENSE-MIT' | sha256sum -c -
  cargo metadata --locked --no-deps --format-version 1 |
    jq -e '.packages[] | select(.name == "mailcraft-web") | .version == "0.19.0" and .license == "MIT OR Apache-2.0"'
elif [[ "$app" == notecraft ]]; then
  # Verify the pinned v0.0.42 license before applying local patches under MIT.
  echo '4071a61b6906ad3ad81a48b048c51dd5f6f482dec8f5ba0cbacc13b4586d9e9e  LICENSE-MIT' | sha256sum -c -
  cargo metadata --locked --no-deps --format-version 1 |
    jq -e '.packages[] | select(.name == "notecraft-ui-egui") | .version == "0.0.42" and .license == "MIT OR Apache-2.0"'
fi
if compgen -G "$mods/$app/*-file-window.patch" >/dev/null; then
  git apply "$mods/shared/001-file-window.patch"
  rustc --edition=2024 --test crates/ui-egui/src/file_window.rs -o "$work/test-picker"
  "$work/test-picker"
fi
for patch in "$mods/$app/"*.patch; do
  IFS= read -r first < "$patch" || exit 1
  [[ "$first" == "diff --git "* ]] || exit 1
done
git apply "$mods/$app/"*.patch
if [[ -z "$trunk_version" ]]; then
  if [[ "$app" != lightcraft ]]; then
    # Catch transitive feature changes that would re-enable native threads on WASM.
    # EffectCraft's browser export uses its own copy of the encoder package.
    encoder='^craft-video '
    if [[ "$app" == effectcraft ]]; then encoder='^craft-video .*rev=a4db799563c9ccd7217e1731ec34c58f6ba57248'; fi
    cargo tree --locked --target wasm32-unknown-unknown -p "$app-web" --prefix none --format '{p} {f}' > "$work/features"
    grep "$encoder" "$work/features" | grep 'h264-encode' > "$work/encoder"
    if grep -w threads "$work/encoder"; then exit 1; fi
  fi
  # The app's own web task emits its worker and WASM loader.
  PATH="$work/bin:$PATH" CARGO_TARGET_DIR="$work/target" cargo xtask web
  if [[ "$app" == lightcraft ]]; then
    dist="$work/target/web-site"
    grep -Fq 'id="lightcraft_canvas"' "$dist/index.html"
    for asset in lightcraft_web.js lightcraft_web_bg.wasm worker.js; do
      test -s "$dist/$asset"
    done
    grep -Fq 'lightcraft_web.js' "$dist/index.html"
    cp docs/brand/LICENSE-brand.txt "$dist/"
    printf '%s\n' 0.23.0 > "$dist/VERSION"
  else
    dist="$work/target/web/dist"
  fi
else
  # Trunk's offline flag also applies to Cargo. Fetch locked dependencies first.
  (
    cd "apps/$app-web"
    cargo fetch --locked
    PATH="$work/bin:$PATH" "$work/bin/trunk" build --release --offline
  )
  dist=dist/web
  if [[ "$app" == notecraft ]]; then dist=apps/notecraft-web/dist; fi
  # Trunk lists the snippets' preload links in random order. Sort them so rebuilds are byte-identical.
  perl -0pi -e 's{(?:<link rel="modulepreload"[^>]*>)+}{my ($main, @snippets) = $& =~ /<link[^>]*>/g; join "", $main, sort @snippets}e' "$dist/index.html"
  if [[ "$app" == designcraft || "$app" == cadcraft ]]; then
    grep -Fq "id=\"${app}_canvas\"" "$dist/index.html"
    for asset in "$dist"/*.js "$dist"/*.wasm; do
      test -s "$asset"
      grep -Fq "${asset##*/}" "$dist/index.html"
    done
    cp docs/brand/LICENSE-brand.txt "$dist/"
    printf '%s\n' "$version" > "$dist/VERSION"
  elif [[ "$app" == gridcraft ]]; then
    grep -Fq 'id="gridcraft_canvas"' "$dist/index.html"
    for asset in "$dist"/*.js "$dist"/*.wasm; do
      test -s "$asset"
      grep -Fq "${asset##*/}" "$dist/index.html"
    done
    cp docs/brand/LICENSE-brand.txt "$dist/"
    printf '%s\n' 0.20.0 > "$dist/VERSION"
  elif [[ "$app" == deckcraft ]]; then
    grep -Fq 'id="deckcraft_canvas"' "$dist/index.html"
    for asset in "$dist"/*.js "$dist"/*.wasm; do
      test -s "$asset"
      grep -Fq "${asset##*/}" "$dist/index.html"
    done
    cp docs/brand/LICENSE-brand.txt "$dist/"
    printf '%s\n' 0.20.0 > "$dist/VERSION"
  elif [[ "$app" == wordcraft ]]; then
    grep -Fq 'id="wordcraft_canvas"' "$dist/index.html"
    for asset in "$dist"/*.js "$dist"/*.wasm; do
      test -s "$asset"
      grep -Fq "${asset##*/}" "$dist/index.html"
    done
    cp docs/brand/LICENSE-brand.txt "$dist/"
    printf '%s\n' 0.21.0 > "$dist/VERSION"
  elif [[ "$app" == texturecraft ]]; then
    grep -Fq 'id="texturecraft_canvas"' "$dist/index.html"
    for asset in "$dist"/*.js "$dist"/*.wasm; do
      test -s "$asset"
      grep -Fq "${asset##*/}" "$dist/index.html"
    done
    cp docs/brand/LICENSE-brand.txt "$dist/"
    printf '%s\n' 0.7.3 > "$dist/VERSION"
  elif [[ "$app" == pdfcraft ]]; then
    grep -Fq 'id="pdfcraft"' "$dist/index.html"
    # The page names its own files and the text recognition worker's loader, which leads to the rest.
    for asset in "$dist"/*.js "$dist"/*.wasm; do
      test -s "$asset"
      grep -Fq "${asset##*/}" "$dist/index.html" "$dist"/*.js
    done
    # Scan & OCR loads its models from the site. The task checks each against its pinned digest.
    cargo xtask models "$PWD/$dist/models"
    for model in text-detection.onnx text-recognition.onnx; do
      test -s "$dist/models/$model"
      test -s "$dist/models/$model.LICENCE.txt"
    done
    test -s "$dist/models/ATTRIBUTION.txt"
    cp docs/brand/LICENSE-brand.txt "$dist/"
    printf '%s\n' 0.23.2 > "$dist/VERSION"
  elif [[ "$app" == mailcraft ]]; then
    grep -Fq 'id="mailcraft_canvas"' "$dist/index.html"
    for asset in "$dist"/*.js "$dist"/*.wasm; do
      test -s "$asset"
      grep -Fq "${asset##*/}" "$dist/index.html"
    done
    printf '%s\n' 0.19.0 > "$dist/VERSION"
  elif [[ "$app" == notecraft ]]; then
    grep -Fq 'id="notecraft_canvas"' "$dist/index.html"
    # The same Trunk recipe serves Desktop's local editions. Keep OCR offline.
    for file in text-detection.onnx text-recognition.onnx LICENSE-CC-BY-SA-4.0.txt; do
      test -s "$dist/models/ocr/$file"
      cmp "assets/models/ocr/$file" "$dist/models/ocr/$file"
    done
    for asset in "$dist"/*.js "$dist"/*.wasm; do
      test -s "$asset"
      grep -Fq "${asset##*/}" "$dist/index.html"
    done
    printf '%s\n' 0.0.42 > "$dist/VERSION"
  else
    test -s "$dist/agent-native.js"
  fi
fi
test -s "$dist/index.html"
for asset in "$dist"/*.wasm; do test -s "$asset"; done
mkdir -p "$out/font-notices"
cp -R "$dist/." "$out/"
# PhotoCraft's WASM skips embedded craft fonts. Serve one Japanese fallback on demand
# without copying the entire font checkout into every Desktop download.
if [[ "$app" == photocraft ]]; then
  font=fonts/biz-ud-pgothic/BIZUDPGothic-Regular.ttf
  mkdir -p "$out/${font%/*}"
  license=${font%/*}/OFL.txt
  cp "$CRAFT_FONTS_DIR/$font" "$out/$font"
  cp "$CRAFT_FONTS_DIR/$license" "$out/$license"
  (cd "$out" && sha256sum -c - <<EOF
258d7156c165f2ff774b6efee637c22c3b950de0d8a10e501137061bc8085d01  $font
e753d7155d53c747d037a445e584c8ecfca6dd79846db610417e282a736b28bc  $license
EOF
  )
  # Web PhotoCraft defaults to Hans for shared Han characters such as 東京.
  grep -F " | $font | " "$CRAFT_FONTS_DIR/fonts/manifest.txt" |
    sed 's/ | Jpan,Latn | / | Jpan,Hans,Latn | /' > "$out/fonts/manifest.txt"
  grep -Fq ' | Jpan,Hans,Latn | ' "$out/fonts/manifest.txt"
fi
if [[ "$app" == designcraft ]]; then
  cp NOTICE LICENSE-* ASSETS.md "$out/"
  cp ASSETS.md "$out/ATTRIBUTION.md"
elif test -f ATTRIBUTION.md; then
  cp NOTICE LICENSE-* ATTRIBUTION.md "$out/"
else
  cp NOTICE LICENSE-* assets/ATTRIBUTION.md "$out/"
fi
if test -d licenses; then cp -R licenses "$out/"; fi
if [[ -n "${CRAFT_FONTS_DIR:-}" ]]; then
  cp "$CRAFT_FONTS_DIR"/{ATTRIBUTION.md,LICENSE-*} "$out/font-notices/"
  (cd "$CRAFT_FONTS_DIR" && find fonts -name '*.txt' -exec cp --parents '{}' "$out/font-notices/" \;)
elif [[ "$app" == notecraft ]]; then
  cp assets/fonts/OFL-NotoSansCJKsc.txt "$out/"
  cp assets/fonts/OFL-*.txt assets/fonts/LICENSE-* "$out/font-notices/"
fi
if [[ -n "${CRAFT_I18N_DIR:-}" ]]; then
  mkdir -p "$out/i18n-notices"
  cp "$CRAFT_I18N_DIR"/{ATTRIBUTION.md,LICENSE-*} "$out/i18n-notices/"
fi
if [[ "$app" == gridcraft || "$app" == deckcraft || "$app" == wordcraft || "$app" == pdfcraft || "$app" == texturecraft || "$app" == lightcraft || "$app" == designcraft || "$app" == cadcraft ]]; then
  for notice in NOTICE LICENSE-MIT LICENSE-APACHE LICENSE-brand.txt ATTRIBUTION.md font-notices/ATTRIBUTION.md; do
    test -s "$out/$notice"
  done
  if [[ "$app" == wordcraft || "$app" == pdfcraft || "$app" == texturecraft ]]; then
    for notice in i18n-notices/ATTRIBUTION.md i18n-notices/LICENSE-MIT i18n-notices/LICENSE-APACHE; do
      test -s "$out/$notice"
    done
  fi
elif [[ "$app" == mailcraft ]]; then
  for notice in NOTICE LICENSE-MIT LICENSE-APACHE ATTRIBUTION.md font-notices/ATTRIBUTION.md; do
    test -s "$out/$notice"
  done
elif [[ "$app" == notecraft ]]; then
  for notice in NOTICE LICENSE-MIT LICENSE-APACHE ATTRIBUTION.md OFL-NotoSansCJKsc.txt licenses/PDF-RENDERING-NOTICES.txt; do
    test -s "$out/$notice"
  done
fi
