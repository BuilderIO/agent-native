#!/bin/sh
# Safe local ANSI palette and sample diff preview for checking light/dark theme contrast.

printf '\nANSI 0-7:  '
for c in 0 1 2 3 4 5 6 7; do
  printf '\033[4%sm  \033[0m ' "$c"
done

printf '\nANSI 8-15: '
for c in 0 1 2 3 4 5 6 7; do
  printf '\033[10%sm  \033[0m ' "$c"
done

printf '\n\nSample diff:\n'
printf '\033[31m- theme = default\033[0m\n'
printf '\033[32m+ theme = dark:Catppuccin Frappe,light:Catppuccin Latte\033[0m\n'
printf '\033[34m# Reload with Cmd+Shift+, (macOS) or Ctrl+Shift+, (Linux)\033[0m\n\n'
