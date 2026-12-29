# The browser tests need a headless Firefox. This machine has Firefox but is
# missing the system libraries it loads at start (GTK and friends), and there is
# no root to install them. They are unpacked into /tmp and pointed at here.
#
# Use it before a browser test:
#   source scripts/browser-env.sh
#   node scripts/test-release-note.mjs
#
# After a restore /tmp is empty, so rebuild the libraries first:
#   bash scripts/browser-env.sh --rebuild

BROWSER_HOME="${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}"
LIBS=/tmp/tsf-browser-libs
FIREFOX_DIR="$(ls -d "$BROWSER_HOME"/firefox-*/firefox 2>/dev/null | head -1)"

rebuild_libs() {
  echo "downloading the browser libraries into $LIBS"
  local root=/tmp/aptroot
  rm -rf "$root"
  mkdir -p "$root/var/lib/apt/lists/partial" "$root/var/lib/dpkg" "$root/var/cache/apt/archives/partial" "$root/etc/apt/sources.list.d"
  cp /etc/apt/sources.list.d/ubuntu.sources "$root/etc/apt/sources.list.d/" 2>/dev/null
  : > "$root/var/lib/dpkg/status"
  apt-get -y -o "Dir=$root" -o "Dir::State::status=$root/var/lib/dpkg/status" -o "Dir::Cache=$root/var/cache/apt" -o Acquire::Languages=none update >/dev/null 2>&1
  apt-get -y -o "Dir=$root" -o "Dir::State::status=$root/var/lib/dpkg/status" -o "Dir::Cache=$root/var/cache/apt" \
    -o APT::Get::Download-Only=true -o Debug::NoLocking=1 --no-install-recommends \
    install libgtk-3-0t64 libnss3 libnspr4 libasound2t64 libdbus-1-3 libx11-xcb1 libxcomposite1 \
    libxcursor1 libxdamage1 libxi6 libxrandr2 libxfixes3 libxrender1 libxtst6 libpango-1.0-0 \
    libpangocairo-1.0-0 libcairo2 libcairo-gobject2 libgdk-pixbuf-2.0-0 libatk1.0-0t64 \
    libglib2.0-0t64 libfontconfig1 libfreetype6 >/dev/null 2>&1
  rm -rf "$LIBS"
  mkdir -p "$LIBS"
  local count=0
  for deb in "$root"/var/cache/apt/archives/*.deb; do
    dpkg-deb -x "$deb" "$LIBS" && count=$((count + 1))
  done
  echo "unpacked $count packages into $LIBS"
}

if [ "$1" = "--rebuild" ] || [ ! -f "$LIBS/usr/lib/x86_64-linux-gnu/libgtk-3.so.0" ]; then
  rebuild_libs
fi

export PLAYWRIGHT_BROWSERS_PATH="$BROWSER_HOME"
export PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1
export LD_LIBRARY_PATH="$LIBS/usr/lib/x86_64-linux-gnu${FIREFOX_DIR:+:$FIREFOX_DIR}"
export FONTCONFIG_PATH="$LIBS/etc/fonts"

if [ -z "$FIREFOX_DIR" ]; then
  echo "no Firefox found under $BROWSER_HOME; run: npx playwright install firefox" >&2
fi
