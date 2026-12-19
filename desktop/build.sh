#!/bin/sh
# Builds the desktop app (a Tauri 2 window around the web app at the repository root) in Docker:
#
#   sh desktop/build.sh [linux|windows|both]
#
# into desktop/dist/:
# - WhiteNoiseGenerator-<version>-x86_64.AppImage: Linux x86_64, built on Ubuntu 22.04 (needs glibc 2.35 or
#   newer), with the static type-2 AppImage runtime (no libfuse2 needed) and GStreamer for the page's audio;
# - WhiteNoiseGenerator-<version>-windows-x64.zip: WhiteNoiseGenerator.exe alone, with the C runtime linked in;
#   it uses the WebView2 runtime that Windows 10 and 11 already have.
# The version is tauri.conf.json's. The web app's files are copied unchanged into desktop/web/ for the build.
#
# The build images are WARP's (github.com/bigflyy/warp, packaging/Dockerfile; built there by
# scripts/build-zapp.sh): zapp-build:linux (Ubuntu 22.04, tauri-cli 2.13.1, linuxdeploy and the AppImage runtime
# pinned by SHA-256, LDAI_RUNTIME_FILE, NO_STRIP) and zapp-build:windows (cargo-xwin, which downloads Microsoft's
# CRT and Windows SDK once, accepting Microsoft's licence for them). Other images: WNG_LINUX_IMAGE,
# WNG_WINDOWS_IMAGE. Cargo's caches live in the Docker volumes wng-build-*.
set -eu

if [ "${1:-}" = --inside ]; then
    # ---- inside the build image: the sources are in ~/src, the files go to ~/out ----
    system=$2 version=$3
    src=$HOME/src
    out=$HOME/out
    export CARGO_TARGET_DIR=$HOME/target
    die() { printf 'build: %s\n' "$*" >&2; exit 1; }
    rm -rf "$src/desktop/web" && mkdir -p "$src/desktop/web"
    (cd "$src" && cp -R index.html app.js audio.js curve.js modes.js response.js state.js style.css sw.js \
        manifest.webmanifest icons "$src/desktop/web/")
    cd "$src/desktop/src-tauri"
    cargo tauri icon ../../icons/icon-512.png -o icons > /dev/null
    if [ "$system" = windows ]; then
        triple=x86_64-pc-windows-msvc
        export XWIN_ACCEPT_LICENSE=1 XWIN_HTTP_RETRY=5
        build() { timeout 1800 cargo tauri build --runner cargo-xwin --target "$triple" --no-bundle -- --locked; }
    else
        rm -rf "$CARGO_TARGET_DIR/release/bundle"
        # WebKitGTK ignores writing-mode on range inputs, so the EQ sliders would lie flat: the Linux build's copy
        # of style.css gets WebKit's vertical slider too (the web app and the Windows build keep theirs as is).
        cat "$src/desktop/linux.css" >> "$src/desktop/web/style.css"
        # linuxdeploy's GStreamer plugin needs patchelf on PATH: take the one inside the pinned linuxdeploy.
        (cd "$HOME" && rm -rf squashfs-root && "$HOME/.cache/tauri/linuxdeploy-07333c6-x86_64/linuxdeploy-07333c6-x86_64.AppImage" \
            --appimage-extract usr/bin/patchelf > /dev/null)
        export PATH="$HOME/squashfs-root/usr/bin:$PATH"
        build() { cargo tauri build --verbose --bundles appimage -- --locked; }
    fi
    # tauri-cli always makes an inotify watcher; when the host's limit is used up it fails with TooManyOpenFiles:
    # try that again. cargo-xwin's first download of Microsoft's files once stalled: up to 3 tries of 30 minutes.
    tries=0
    until build 2>&1 | tee "$HOME/build.log" && ! grep -Eq 'Error failed to|panicked|TooManyOpenFiles' "$HOME/build.log" \
        && grep -Eq 'Finished' "$HOME/build.log"; do
        tries=$((tries + 1))
        if grep -q TooManyOpenFiles "$HOME/build.log"; then
            [ "$tries" -lt 120 ] || die "no inotify watcher free for half an hour"
            sleep 15
        else
            [ "$system" = windows ] && [ "$tries" -lt 3 ] || die "the build failed (above)"
        fi
        echo "build: trying again ($tries)"
    done
    if [ "$system" = windows ]; then
        exe=$CARGO_TARGET_DIR/$triple/release/WhiteNoiseGenerator.exe
        file -b "$exe" | grep -q 'PE32+ executable.*x86-64' || die "not a 64-bit Windows program"
        dlls=$(llvm-readobj --coff-imports "$exe" | sed -n 's/^ *Name: *//p' | tr 'A-Z' 'a-z' | sort -u | tr '\n' ' ')
        case "$dlls" in *vcruntime* | *msvcp* | *api-ms-win-crt*) die "the program imports the C runtime: $dlls" ;; esac
        echo "build: WhiteNoiseGenerator.exe imports $dlls"
        zip=$out/WhiteNoiseGenerator-$version-windows-x64.zip
        rm -f "$zip"
        python3 -I -c 'import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.write(sys.argv[2], "WhiteNoiseGenerator.exe")' "$zip" "$exe"
    else
        image=$(find "$CARGO_TARGET_DIR/release/bundle/appimage" -maxdepth 1 -name '*.AppImage' | head -n 1)
        [ -f "$image" ] || die "no AppImage"
        cp "$image" "$out/WhiteNoiseGenerator-$version-x86_64.AppImage"
        chmod 0755 "$out/WhiteNoiseGenerator-$version-x86_64.AppImage"
    fi
    exit 0
fi

# ---- on the host ----
cd "$(dirname "$0")/.."
repo=$(pwd -P)
systems="linux windows"
case "${1:-both}" in
    linux | windows) systems=$1 ;;
    both) ;;
    *) echo "usage: sh desktop/build.sh [linux|windows|both]" >&2; exit 2 ;;
esac
version=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' desktop/src-tauri/tauri.conf.json)
[ -n "$version" ] || { echo "build: no version in tauri.conf.json" >&2; exit 1; }
out=$repo/desktop/dist
mkdir -p "$out"
# The crates are fetched here, on the host, into a cache of this build's own, and the containers build offline
# (on the owner's PC, containers' TLS connections to crates.io failed often while the host's worked).
cargo_home=${WNG_CARGO_HOME:-$HOME/.cache/wng-cargo}
mkdir -p "$cargo_home/registry"
tries=0
until (cd desktop/src-tauri && CARGO_HOME=$cargo_home cargo fetch --locked); do
    tries=$((tries + 1))
    [ "$tries" -lt 5 ] || { echo "build: cargo fetch failed 5 times" >&2; exit 1; }
done
for system in $systems; do
    if [ "$system" = linux ]; then image=${WNG_LINUX_IMAGE:-zapp-build:linux}; else image=${WNG_WINDOWS_IMAGE:-zapp-build:windows}; fi
    docker image inspect "$image" > /dev/null 2>&1 \
        || { echo "build: no image $image (build it in the warp repository: sh scripts/build-zapp.sh $system)" >&2; exit 1; }
    echo "build: $system $version in $image"
    set -- --rm -i --user "$(id -u):$(id -g)" -e CARGO_NET_OFFLINE=true \
        -v "$cargo_home/registry:/home/builder/.cargo/registry" \
        -v "wng-build-target-$system:/home/builder/target" -v "$out:/home/builder/out"
    [ "$system" = linux ] || set -- "$@" -v wng-build-xwin:/home/builder/.cache/cargo-xwin
    # The web app's files and desktop/ (without its build outputs), as they are in the working tree.
    tar -cf - --exclude=desktop/src-tauri/target --exclude=desktop/src-tauri/icons --exclude=desktop/src-tauri/gen \
        --exclude=desktop/web --exclude=desktop/dist index.html app.js audio.js curve.js modes.js response.js \
        state.js style.css sw.js manifest.webmanifest icons desktop \
        | docker run "$@" "$image" sh -c 'mkdir -p "$HOME/src" && tar -xf - -C "$HOME/src" &&
            sh "$HOME/src/desktop/build.sh" --inside "$0" "$1"' "$system" "$version"
done
(cd "$out" && find . -maxdepth 1 -type f -name 'WhiteNoiseGenerator-*' -printf '%f\n' | sort | xargs sha256sum -- > SHA256SUMS)
ls -la "$out" && cat "$out/SHA256SUMS"
