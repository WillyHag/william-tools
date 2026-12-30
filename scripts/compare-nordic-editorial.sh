#!/usr/bin/env bash
set -euo pipefail
reference_dir=${1:?Oppgi prototypens screenshots-mappe}
capture_dir=${2:?Oppgi mappen med lokale PNG-bilder}
output_dir=${3:?Oppgi målmappen}
font=${NORDIC_FONT:-$(fc-match -f '%{file}' 'Noto Sans')}
mkdir -p "$output_dir/implementasjon" "$output_dir/sammenligning"
for screen in today arcade numerix profile; do
  for theme in light dark; do
    for device in desktop mobile; do
      name="$screen-$theme-$device"
      reference="$reference_dir/$name.jpg"
      capture="$capture_dir/$name.png"
      read -r width height < <(magick identify -format '%w %h\n' "$reference")
      read -r actual_width actual_height < <(magick identify -format '%w %h\n' "$capture")
      if [[ "$width" != "$actual_width" || "$height" != "$actual_height" ]]; then
        echo "Ulik bildestørrelse for $name" >&2
        exit 1
      fi
      magick "$capture" -strip -quality 90 "$output_dir/implementasjon/$name.webp"
      magick \
        \( -size "${width}x40" xc:'#293c30' -font "$font" -pointsize 18 -fill '#fff6df' -gravity northwest -annotate +12+8 'Godkjent prototype' \) \
        \( -size "${width}x40" xc:'#31533e' -font "$font" -pointsize 18 -fill '#fff6df' -gravity northwest -annotate +12+8 'Implementert løsning' \) \
        +append /tmp/polymath-comparison-header.png
      magick "$reference" "$capture" +append /tmp/polymath-comparison-body.png
      magick /tmp/polymath-comparison-header.png /tmp/polymath-comparison-body.png -append -strip -quality 88 "$output_dir/sammenligning/$name.webp"
    done
  done
done
