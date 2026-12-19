# Sourced from .zshrc in a local Ghostty shell.
[[ -o interactive && ${TERM_PROGRAM-} == ghostty && -z ${SSH_CONNECTION-} ]] || return 0

typeset -g _an_ghostty_helper=${${(%):-%x}:A:h}/suggest.ts
autoload -Uz read-from-minibuffer

_an_ghostty_suggest() {
  emulate -L zsh
  [[ $CONTEXT == start && -z $PREBUFFER && -z ${_an_suggesting-} ]] || return 0
  local _an_suggesting=1
  local provider=${AN_GHOSTTY_PROVIDER:-} REPLY suggestion key
  if [[ -z $provider ]]; then
    if (( $+commands[codex] )); then provider=codex
    elif (( $+commands[claude] )); then provider=claude
    fi
  fi
  if [[ $provider != codex && $provider != claude ]] || (( ! $+commands[$provider] )); then
    zle -M 'Install and sign in to Codex or Claude Code to suggest commands.'
    return 0
  fi
  if (( ! $+commands[node] )) || [[ ! -r $_an_ghostty_helper ]]; then
    zle -M 'Command suggestions need Node 22.18+ and the Ghostty mod files.'
    return 0
  fi

  read-from-minibuffer "Ask $provider › " || return 0
  [[ -n ${REPLY//[[:space:]]/} ]] || return 0
  zle -R "Asking $provider…"
  if ! suggestion=$(print -rn -- "$REPLY" | command node "$_an_ghostty_helper" "$provider" 2>/dev/null); then
    zle -M "No command from $provider. Check CLI sign-in and try again."
    return 0
  fi

  # Never treat keys queued before the preview appeared as consent to insert.
  while (( PENDING )); do
    read -rk 1 key || return 0
  done
  local +h POSTDISPLAY=$'\n'"$suggestion"$'\n''Tab to edit · Esc to dismiss'
  zle -R
  while read -rk 1 key; do
    case $key in
      $'\r'|$'\n') continue ;;
      $'\t')
        (( PENDING || KEYS_QUEUED_COUNT )) && continue
        [[ -z $BUFFER ]] || zle .push-input || return 0
        BUFFER=$suggestion
        CURSOR=${#BUFFER}
        zle -M 'Review the command before running it.'
        break ;;
      *) break ;;
    esac
  done
}

zle -N _an_ghostty_suggest
bindkey -M emacs $'\e[105;9u' _an_ghostty_suggest
bindkey -M viins $'\e[105;9u' _an_ghostty_suggest
