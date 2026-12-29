// Readline owns both the current input and its replacement. These bindings never accept a line.
module.exports = String.raw`
__pt_cd_emit() {
  local LC_ALL=C ch i value=$1
  for ((i=0;i<${'${#value}'};i++)); do
    ch=${'${value:i:1}'}
    case $ch in [a-zA-Z0-9/._~-]) printf '%s' "$ch";; *) printf '%%%02X' "'$ch";; esac
  done
}
__pt_cd_query() {
  __pt_cd_line=$READLINE_LINE __pt_cd_point=$READLINE_POINT __pt_cd_options=()
  printf '\033]777;cd;'
  __pt_cd_collect
  printf '\007'
}
__pt_cd_collect() {
  local LC_ALL=C token word='' dir prefix base item label stem escaped ch i count=0 max=32
  local forbidden=$'\\\x22\x27\x24\x60 ;|&<>(){}*?[]!#'
  ((READLINE_POINT == ${'${#READLINE_LINE}'})) || return 0
  [[ -z $CDPATH && $READLINE_LINE =~ ^(cd[[:blank:]]+)(.*)$ ]] || return 0
  stem=${'${BASH_REMATCH[1]}'} token=${'${BASH_REMATCH[2]}'}
  for ((i=0;i<${'${#token}'};i++)); do
    ch=${'${token:i:1}'}
    if [[ $ch == \\ ]]; then
      ((++i < ${'${#token}'})) || return 0
      ch=${'${token:i:1}'}
      [[ $ch != '~' ]] || return 0
    elif [[ $forbidden == *"$ch"* ]]; then
      return 0
    fi
    [[ $ch != [[:cntrl:]] ]] || return 0
    word+=$ch
  done
  [[ $word != -* && ($word != '~'* || $word == '~/'*) ]] || return 0
  case $word in
    */*) dir=${'${word%/*}'}/; prefix=${'${word##*/}'};;
    *) dir=''; prefix=$word;;
  esac
  case $dir in '~/'*) base=$HOME/${'${dir:2}'};; *) base=${'${dir:-./}'};; esac
  shopt -s nullglob
  local -a matches=("$base""$prefix"*/)
  shopt -u nullglob
  # Globbing uses Bash's locale order; make it stable and case-insensitive for display.
  if ((${'${#matches[@]}'})); then
    mapfile -t matches < <(printf '%s\n' "${'${matches[@]}'}" | LC_ALL=C sort -f)
  fi
  for item in "${'${matches[@]}'}"; do
    [[ -d $item && -x $item ]] || continue
    label=${'${item#"$base"}'}
    [[ $label != *[[:cntrl:]]* ]] || continue
    escaped=''
    token=$dir$label
    for ((i=0;i<${'${#token}'};i++)); do
      ch=${'${token:i:1}'}
      if [[ $forbidden == *"$ch"* || ($ch == '~' && $i != 0) ]]; then escaped+=\\; fi
      escaped+=$ch
    done
    __pt_cd_options+=("$stem$escaped")
    if ((count > 0)); then printf ';'; fi
    __pt_cd_emit "$label"
    ((++count >= max)) && break
  done
  return 0
}
__pt_cd_apply() {
  local result=rejected
  if [[ $READLINE_LINE == "$__pt_cd_line" && $READLINE_POINT == "$__pt_cd_point" && -n ${'${__pt_cd_options[$1]-}'} ]]; then
    local LC_ALL=C
    READLINE_LINE=${'${__pt_cd_options[$1]}'}
    READLINE_POINT=${'${#READLINE_LINE}'}
    result=applied
  fi
  __pt_cd_options=()
  printf '\033]777;%s\007' "$result"
}
if [[ $- == *i* && $TERM == xterm-256color && -z $TMUX ]] && shopt -oq emacs; then
  bind -x '"\e[99;777~":__pt_cd_query'
  for __pt_index in {0..31}; do
    bind -x "\"\\e[99;$((778+__pt_index))~\":__pt_cd_apply $__pt_index"
  done
  unset __pt_index
  __pt_cd_prompt() { local previous=$?; printf '\033]777;ready\007'; return "$previous"; }
  PROMPT_COMMAND+=(__pt_cd_prompt)
fi`;
