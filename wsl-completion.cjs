// Readline owns the input line; this per-shell cache never executes candidates.
module.exports = String.raw`
__pt_cd_emit() {
  local LC_ALL=C ch i value=$1
  for ((i=0;i<\${#value};i++)); do
    ch=\${value:i:1}
    case $ch in [a-zA-Z0-9/._~-]) printf '%s' "$ch";; *) printf '%%%02X' "'$ch";; esac
  done
}
__pt_cd_query() {
  __pt_cd_line=$READLINE_LINE __pt_cd_point=$READLINE_POINT __pt_cd_options=()
  local LC_ALL=C
  if ((READLINE_POINT == \${#READLINE_LINE})); then
    if [[ $READLINE_LINE =~ ^[[:blank:]]*([a-zA-Z0-9_][a-zA-Z0-9_.+-]*)$ ]]; then
      local prefix=\${BASH_REMATCH[1]}
      [[ $PATH == "$__pt_cmd_path" ]] || __pt_cmd_rebuild
      printf '\033]777;cmd;'
      __pt_command_collect "$prefix"
      printf '\007'
      return
    fi
    if [[ $READLINE_LINE =~ ^([[:blank:]]*)(conda)[[:blank:]]+([a-zA-Z0-9_][a-zA-Z0-9_.+-]*)$ ]]; then
      printf '\033]777;arg;'
      __pt_help_command_collect "\${BASH_REMATCH[1]}\${BASH_REMATCH[2]} " "\${BASH_REMATCH[3]}"
      printf '\007'
      return
    fi
  fi
  printf '\033]777;cd;'
  __pt_cd_collect
  printf '\007'
}
__pt_cmd_path=$PATH
__pt_cmd_files=()
__pt_cmd_rebuild() {
  local dir file name
  local -A seen=()
  local -a fresh=() path_dirs
  local IFS=:
  read -r -a path_dirs <<< "$PATH"
  for dir in "\${path_dirs[@]}"; do
    [[ -n $dir && -d $dir && -x $dir ]] || continue
    case $dir in /mnt/[a-zA-Z]/*|/media/*) continue;; esac
    for file in "$dir"/*; do
      [[ -f $file && -x $file ]] || continue
      name=\${file##*/}
      [[ $name =~ ^[a-zA-Z0-9_][a-zA-Z0-9_.+-]*$ && \${name,,} != *.dll && -z \${seen[$name]-} ]] || continue
      seen[$name]=1
      fresh+=("$name")
    done
  done
  if ((\${#fresh[@]})); then
    mapfile -t __pt_cmd_files < <(printf '%s\n' "\${fresh[@]}" | LC_ALL=C sort -fu)
  else
    __pt_cmd_files=()
  fi
  __pt_cmd_path=$PATH
}
__pt_cmd_rebuild
declare -A __pt_help_cache=()
__pt_help_command_collect() {
  local stem=$1 prefix=$2 line name count=0
  local -a candidates=()
  # Conda exposes its subcommands in a stable, human-readable help section.
  # Cache the result per shell; do not run help on every keystroke.
  if [[ -z \${__pt_help_cache[conda]+x} ]]; then
    local help='' help_file help_pid elapsed=0
    help_file=$(mktemp 2>/dev/null) || help_file=''
    if [[ -n $help_file ]]; then
      (conda --help >"$help_file" 2>/dev/null) & help_pid=$!
      while kill -0 "$help_pid" 2>/dev/null && ((elapsed < 20)); do
        sleep 0.1
        ((++elapsed))
      done
      if kill -0 "$help_pid" 2>/dev/null; then kill "$help_pid" 2>/dev/null; fi
      wait "$help_pid" 2>/dev/null
      help=$(cat "$help_file" 2>/dev/null)
      rm -f "$help_file"
    fi
    __pt_help_cache[conda]="$(printf '%s\n' "$help" | awk '
      /^[[:space:]]*commands:[[:space:]]*$/ { in_commands=1; next }
      in_commands && /^[[:space:]]*[a-zA-Z0-9][a-zA-Z0-9_.-]*([[:space:]]+\([^)]*\))?[[:space:]]{2,}/ {
        line=$0; sub(/^[[:space:]]*/, "", line); name=line; sub(/[[:space:]].*$/, "", name); sub(/\(.*/, "", name); print name
      }
      in_commands && /^[^[:space:]]/ { in_commands=0 }
    ' | LC_ALL=C sort -fu)"
  fi
  while IFS= read -r name; do
    [[ -n $name && $name == "$prefix"* ]] || continue
    candidates+=("$name")
  done <<< "\${__pt_help_cache[conda]}"
  for name in "\${candidates[@]}"; do
    __pt_cd_options+=("$stem$name ")
    ((count > 0)) && printf ';'
    __pt_cd_emit "$name"
    ((++count >= 32)) && break
  done
}
__pt_command_collect() {
  local LC_ALL=C prefix=$1 name stem kind count=0
  local -A seen=()
  local -a candidates=()
  stem=\${READLINE_LINE%"$prefix"}
  for name in cd cat conda cp curl cut chmod chown clear code; do
    [[ $name == "$prefix"* ]] && builtin type -t -- "$name" >/dev/null && candidates+=("$name")
  done
  while IFS= read -r name; do candidates+=("$name"); done < <(builtin compgen -a -- "$prefix")
  while IFS= read -r name; do candidates+=("$name"); done < <(builtin compgen -b -- "$prefix")
  while IFS= read -r name; do candidates+=("$name"); done < <(builtin compgen -A function -- "$prefix")
  for name in "\${__pt_cmd_files[@]}"; do [[ $name == "$prefix"* ]] && candidates+=("$name"); done
  while IFS= read -r name; do
    [[ $name =~ ^[a-zA-Z0-9_][a-zA-Z0-9_.+-]*$ && -z \${seen[$name]-} ]] || continue
    seen[$name]=1
    kind=$(builtin type -t -- "$name" 2>/dev/null) || continue
    case $kind in alias|builtin|function|file) ;; *) continue;; esac
    __pt_cd_options+=("$stem$name ")
    ((count > 0)) && printf ';'
    __pt_cd_emit "$name"
    ((++count >= 32)) && break
  done < <(printf '%s\n' "\${candidates[@]}" | LC_ALL=C sort -f)
}
__pt_cd_collect() {
  local LC_ALL=C token word='' dir prefix base item label stem escaped ch i count=0 max=32
  local forbidden=$'\\\x22\x27\x24\x60 ;|&<>(){}*?[]!#'
  ((READLINE_POINT == \${#READLINE_LINE})) || return 0
  [[ -z $CDPATH && $READLINE_LINE =~ ^(cd[[:blank:]]+)(.*)$ ]] || return 0
  stem=\${BASH_REMATCH[1]} token=\${BASH_REMATCH[2]}
  for ((i=0;i<\${#token};i++)); do
    ch=\${token:i:1}
    if [[ $ch == \\ ]]; then
      ((++i < \${#token})) || return 0
      ch=\${token:i:1}
      [[ $ch != '~' ]] || return 0
    elif [[ $forbidden == *"$ch"* ]]; then return 0; fi
    [[ $ch != [[:cntrl:]] ]] || return 0
    word+=$ch
  done
  [[ $word != -* && ($word != '~'* || $word == '~/'*) ]] || return 0
  case $word in */*) dir=\${word%/*}/; prefix=\${word##*/};; *) dir=''; prefix=$word;; esac
  case $dir in '~/'*) base=$HOME/\${dir:2};; *) base=\${dir:-./};; esac
  shopt -s nullglob
  local -a matches=("$base""$prefix"*/)
  shopt -u nullglob
  if ((\${#matches[@]})); then mapfile -t matches < <(printf '%s\n' "\${matches[@]}" | LC_ALL=C sort -f); fi
  for item in "\${matches[@]}"; do
    [[ -d $item && -x $item ]] || continue
    label=\${item#"$base"}
    [[ $label != *[[:cntrl:]]* ]] || continue
    escaped=''; token=$dir$label
    for ((i=0;i<\${#token};i++)); do
      ch=\${token:i:1}
      if [[ $forbidden == *"$ch"* || ($ch == '~' && $i != 0) ]]; then escaped+=\\; fi
      escaped+=$ch
    done
    __pt_cd_options+=("$stem$escaped")
    ((count > 0)) && printf ';'
    __pt_cd_emit "$label"
    ((++count >= max)) && break
  done
}
__pt_cd_apply() {
  local result=rejected
  if [[ $READLINE_LINE == "$__pt_cd_line" && $READLINE_POINT == "$__pt_cd_point" && -n \${__pt_cd_options[$1]-} ]]; then
    local LC_ALL=C
    READLINE_LINE=\${__pt_cd_options[$1]}
    READLINE_POINT=\${#READLINE_LINE}
    result=applied
  fi
  __pt_cd_options=()
  printf '\033]777;%s\007' "$result"
}
if [[ $- == *i* && $TERM == xterm-256color && -z $TMUX ]] && shopt -oq emacs; then
  bind -x '"\e[99;777~":__pt_cd_query'
  bind -x '"\e[99;776~":__pt_cmd_rebuild'
  for __pt_index in {0..31}; do
    bind -x "\"\\e[99;$((778+__pt_index))~\":__pt_cd_apply $__pt_index"
  done
  unset __pt_index
  __pt_cd_prompt() { local previous=$?; printf '\033]777;ready\007'; return "$previous"; }
  PROMPT_COMMAND+=(__pt_cd_prompt)
fi`.replaceAll('\\${', '${');
