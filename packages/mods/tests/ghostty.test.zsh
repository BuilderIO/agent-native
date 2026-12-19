# Run with zsh -f tests/ghostty.test.zsh from packages/mods.
emulate -R zsh
setopt errexit pipefail nounset
zmodload zsh/zpty
zmodload zsh/zselect

assets=${0:A:h:h}/assets/ghostty
home=$(mktemp -d)
trap 'zpty -d shell 2>/dev/null || true; rm -rf -- "$home"' EXIT
mkdir -p "$home/bin" "$home/tmp"
ln -s "${commands[node]}" "$home/bin/node"
cat > "$home/bin/codex" <<'PROVIDER'
#!/bin/sh
printf '%s\n' "$@" > "$HOME/args"
pwd > "$HOME/cwd"
cat > "$HOME/request"
test ! -e "$HOME/fail" || exit 1
cat "$HOME/result"
PROVIDER
chmod +x "$home/bin/codex"
ln -s codex "$home/bin/claude"
send() { zpty -w -n shell "$1" }
wait_for() {
  local output= chunk
  until [[ $output == *"$1"* ]]; do
    if zpty -r shell chunk; then
      output+=$chunk
    elif ! zselect -t 500 "$fd"; then
      print -ru2 -- "Missing $1 in ${(V)output}"
      exit 1
    fi
  done
}
probe() {
  send $'\x18p'
  wait_for "Buffer=<$1>"
  [[ ! -e "$home/ran" ]] || { print -u2 'The suggestion executed'; exit 1 }
}
cd "$home"
export HOME=$home TMPDIR=$home/tmp/
config=$(<"$assets/config.ghostty")
[[ $config == 'keybind = super+i=csi:'* ]]
shortcut=$'\e['${config#*csi:}

for provider in codex claude; do
  zpty -b shell exec env -i HOME="$home" TMPDIR="$TMPDIR" TERM_PROGRAM=ghostty TERM=xterm-256color \
    LANG=en_US.UTF-8 PATH="$home/bin:/bin:/usr/bin" AN_GHOSTTY_PROVIDER="$provider" \
    ASSETS="$assets" /bin/zsh -dfi
  fd=$REPLY
  send 'source "$ASSETS/suggest.zsh"; _probe(){ zle -M "Buffer=<$BUFFER>" }; zle -N _probe; bindkey "^Xp" _probe; print REA""DY'$'\r'
  wait_for READY
  print -r -- 'COMMAND: touch ran' > result
  send "draft$shortcut"
  wait_for "Ask $provider"
  send $'list my files\r\t\r'
  wait_for 'Tab to edit'
  send $'\t\r\t'
  wait_for 'Review the command'
  probe 'touch ran'
  [[ $(<request) == *'list my files'* && $(<request) != *draft* && $(<args) != *'list my files'* ]]
  [[ $(<cwd) != $PWD && ! -d $(<cwd) ]]
  send $'\x15true\r'
  wait_for draft
  probe draft
  send "$shortcut"
  wait_for "Ask $provider"
  send $'discard this\r'
  wait_for 'Tab to edit'
  send $'\e'
  probe draft
  for bad in $'COMMAND: ls\ntouch ran' $'COMMAND: ls\e[2J' $'COMMAND: ls\rwhoami' $'COMMAND: ls\u202ewhoami' 'NONE'; do
    print -r -- "$bad" > result
    send "$shortcut"
    wait_for "Ask $provider"
    send $'list files\r'
    wait_for "No command from $provider"
    probe draft
  done
  touch fail
  send "$shortcut"
  wait_for "Ask $provider"
  send $'list files\r'
  wait_for "No command from $provider"
  probe draft
  rm fail
  zpty -d shell
  print -- "$provider passed"
done
