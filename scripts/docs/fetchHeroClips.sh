#!/usr/bin/env bash
# Regenerates apps/docs/public/video/ from Wikimedia Commons: the hero's clips and the Multiview demo's.
#
# The hero plays real game footage. Every clip below is public domain, CC0 or CC BY,
# and the attribution the licences require is on /credits/. Nothing here runs in CI or
# during a build: the encoded output is committed, and this exists so the committed
# output can be reproduced or replaced.
#
# Needs ffmpeg on PATH. Sources are downloaded at Commons' 480p VP9 transcode rather
# than the original upload, which is the same footage at a twentieth of the bytes.
#
#   ./scripts/docs/fetchHeroClips.sh
#
# The bottom of every frame is cropped away. That is not a style choice: it is where
# broadcast lower-thirds, news chyrons and foreground spectators sit, and all three
# read as somebody else's video rather than as a stream in a tab.
#
# The sides are then cropped to 840x580, which is roughly the shape of the window the
# clips play in. That window is as tall as it is because it holds a 320x560 popup at
# the popup's real size, so it is nearer 3:2 than 16:9. Cropping to the target here
# rather than letting `object-fit: cover` do it means one resample instead of two, and
# it means choosing which part of the frame survives instead of always the middle of a
# 16:9 centre-cut.
#
# The start times are not arbitrary. Each source runs from one to eight minutes and most
# of that is a title card, a press conference or a set piece, so the windows below were
# picked by watching each source through and timing the hero's beats against it: each
# hero clip opens a few seconds before the play its card is waiting on, so the hero
# switches in, the play happens on screen, and the hero leaves once it is over.

set -euo pipefail

cd "$(dirname "$0")/../../apps/docs/public/video"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

ua='ArenaSwapDocsBot/1.0 (https://github.com/hiteacheryouare/arenaswap)'
commons='https://upload.wikimedia.org/wikipedia/commons'

# name|commons path|file name|start|seconds|kept fraction of frame height|crf|pan
#
# Three clips, one per sport, and each one a game in a league ArenaSwap tracks so the popup can name
# it: Tampa Bay at St. Louis, Minnesota State at Bemidji State, Oregon at Washington State. A Mexican
# League baseball game and a UEFA Nations League match were dropped for the opposite reason — good
# footage, but neither league is tracked, so no card could describe what was on screen.
#
# Each window is timed against heroGames.ts: Wetherholt makes contact 2.2s in, Bemidji State ties it
# 3s in, and the 3:47 snap is at the start of the football clip. Every clip runs longer than its tab
# stays on screen, so none of them loops back to the start mid-story. The hockey window stops short
# of the source's 28s mark, where it cuts to Bemidji State against a different opponent.
#
# The popup covers the right of the window: at 1440 and 1536 wide, only 14% to 66% of a clip's width
# is ever visible. `pan` places the 840x580 window across the source, 0 at its left edge and 1 at its
# right, and baseball sits hard right so Wetherholt's swing lands left of the popup rather than
# behind it.
#
# The crf is per clip rather than global. Eleven seconds of a fan's 360p upload costs far fewer bits
# than seven seconds of broadcast hockey, and a single quality setting either wastes bytes on the
# still clips or smears the busy ones. The baseball upload is itself 360p, so Commons has no 480p
# transcode of it and the original is fetched instead.
clips=(
	"baseball|e/eb|Wetherholt_homerun_and_first_hit.webm.360p.webm|4.5|11|1|30|1"
	"hockey|3/32|BSU_Men%27s_Hockey_To_Play_In_2019_Mariucci_Classic.webm|13.75|7.5|0.77|34|0.5"
	"football|d/d2|Oregon_vs._Washington_St_-_FOX_COLLEGE_FOOTBALL_HIGHLIGHTS.webm|202|11|0.84|34|0.5"
)

for clip in "${clips[@]}"; do
	IFS='|' read -r name dir file start secs keep crf pan <<<"$clip"
	src="$work/$name.webm"

	url="$commons/transcoded/$dir/$file/$file.480p.vp9.webm"
	[[ "$name" == baseball ]] && url="$commons/$dir/$file"
	curl -sSfL -A "$ua" -o "$src" "$url"

	# -nostdin matters: without it ffmpeg eats a byte of the loop's heredoc and the next
	# iteration looks for a file whose name is missing its first letter.
	ffmpeg -nostdin -hide_banner -loglevel error \
		-ss "$start" -t "$secs" -i "$src" -an \
		-vf "crop=iw:ih*$keep:0:0,crop=ih*1.448:ih:(iw-ih*1.448)*$pan:0,scale=840:580,fps=24" \
		-c:v libx264 -profile:v high -pix_fmt yuv420p \
		-crf "$crf" -preset veryslow -movflags +faststart \
		-y "$name.mp4"

	ffmpeg -nostdin -hide_banner -loglevel error \
		-i "$name.mp4" -frames:v 1 -vf "scale=480:-2" -q:v 6 -y "$name.jpg"

	printf '%-11s %7s  %s\n' "$name" "$(du -h "$name.mp4" | cut -f1)" "$file"
done

# The home page's Multiview demo: four more games, none of them the hero's, cut to 16:9 because a
# Multiview box is a 16:9 picture under its crest bar.
#
# name|commons path|file name|start|seconds|kept fraction of frame height|crf|cropped fraction off the top
#
# The extra field trims a club logo off the top of two of them.
multiview=(
	"soccer|c/c8|Rayan_scores_his_first_goal_for_AFC_Bournemouth_against_Aston_Villa_in_the_2025-26_Premier_League.webm|1.5|6.5|0.86|30|0.13"
	"football|2/27|All_Hands_Update-_Army_vs_Navy.webm|17.5|6|0.90|30|0"
	"wnba|6/65|Golden_State_Valkyries_at_Indiana_Fever_-_May_2026_-_Sarah_Stierch_44.webm|2.75|7|0.80|31|0.27"
	"basketball|a/ac|Hawaii_Basketball_-_Highlights_From_Northern_Arizona_Game.webm|24.5|7|0.78|31|0"
)

mkdir -p multiview
for clip in "${multiview[@]}"; do
	IFS='|' read -r name dir file start secs keep crf top <<<"$clip"
	src="$work/multiview-$name.webm"

	curl -sSfL -A "$ua" -o "$src" "$commons/transcoded/$dir/$file/$file.480p.vp9.webm"

	ffmpeg -nostdin -hide_banner -loglevel error \
		-ss "$start" -t "$secs" -i "$src" -an \
		-vf "crop=iw:ih*($keep-$top):0:ih*$top,crop=ih*16/9:ih:(iw-ih*16/9)/2:0,scale=640:360,setsar=1,fps=24" \
		-c:v libx264 -profile:v high -pix_fmt yuv420p \
		-crf "$crf" -preset veryslow -movflags +faststart \
		-y "multiview/$name.mp4"

	ffmpeg -nostdin -hide_banner -loglevel error \
		-i "multiview/$name.mp4" -frames:v 1 -vf "scale=480:-2" -q:v 6 -y "multiview/$name.jpg"

	printf '%-15s %7s  %s\n' "$name" "$(du -h "multiview/$name.mp4" | cut -f1)" "$file"
done

# The home page's Standby Stream demo: a studio show for the standby tab and a halftime band, cut to
# the demo window's 15:8.
#
# The studio window is the 4.5 s of FOX's MLB Whiparound where the camera is locked off, because the
# set's own logos are painted out with fixed patches and a moving camera would slide them off their
# marks. The three desk screens are covered with a copy of the centre screen whose logo has been
# cloned over with the dot field beside it, the FOX marks on the mugs and the back doors are blurred,
# and the crop takes the top logo and the corner watermark. Re-check every patch by eye if the window
# or the crop moves.
mkdir -p standby

studio_file='Dontrelle_Willis_on_AL_title_contenders_and_Kris_Bryant%27s_role_in_Chicago%27s_lineup_-_MLB_WHIPAROUND.webm'
studio_src="$work/standby-studio.webm"
curl -sSfL -A "$ua" -o "$studio_src" "$commons/transcoded/5/5f/$studio_file/$studio_file.480p.vp9.webm"

ffmpeg -nostdin -hide_banner -loglevel error -ss 11 -i "$studio_src" -frames:v 1 -filter_complex "
	[0]split=3[base][a][b];
	[a]crop=24:92:424:278,split=2[r1][r3];
	[b]crop=24:92:424:278,hflip[r2];
	[base][r1]overlay=348:278[x1];[x1][r2]overlay=372:278[x2];[x2][r3]overlay=396:278[x3];
	[x3]split[y0][y1];[y1]crop=80:28:346:314[mid];[y0][mid]overlay=346:370,crop=238:132:265:269" \
	-y "$work/standby-panel.png"

ffmpeg -nostdin -hide_banner -loglevel error -ss 9 -t 4.5 -i "$studio_src" -i "$work/standby-panel.png" -an -filter_complex "
	[1]split=3[centre][left0][right0];[left0]scale=222:122[left];[right0]scale=206:116[right];
	[0]split=6[v][m1][m2][m3][d1][d2];
	[m1]crop=18:16:224:222,gblur=sigma=3[b1];[m2]crop=18:16:370:215,gblur=sigma=3[b2];[m3]crop=18:16:649:224,gblur=sigma=3[b3];
	[d1]crop=28:14:109:154,gblur=sigma=3[b4];[d2]crop=28:14:153:154,gblur=sigma=3[b5];
	[v][centre]overlay=265:269[p1];[p1][left]overlay=0:288[p2];[p2][right]overlay=542:286[p3];
	[p3][b1]overlay=224:222[p4];[p4][b2]overlay=370:215[p5];[p5][b3]overlay=649:224[p6];
	[p6][b4]overlay=109:154[p7];[p7][b5]overlay=153:154,crop=720:384:80:95,setsar=1,fps=24" \
	-c:v libx264 -profile:v high -pix_fmt yuv420p -crf 30 -preset veryslow -movflags +faststart \
	-y standby/studio.mp4

halftime_file='Centennial_Band_Show_-_Halftime_show.webm'
halftime_src="$work/standby-halftime.webm"
curl -sSfL -A "$ua" -o "$halftime_src" "$commons/transcoded/9/97/$halftime_file/$halftime_file.480p.vp9.webm"

ffmpeg -nostdin -hide_banner -loglevel error -ss 180 -t 4 -i "$halftime_src" -an \
	-vf "crop=854:455:0:10,scale=720:384,setsar=1,fps=24" \
	-c:v libx264 -profile:v high -pix_fmt yuv420p -crf 30 -preset veryslow -movflags +faststart \
	-y standby/halftime.mp4

for name in studio halftime; do
	ffmpeg -nostdin -hide_banner -loglevel error \
		-i "standby/$name.mp4" -frames:v 1 -vf "scale=480:-2" -q:v 6 -y "standby/$name.jpg"
	printf '%-15s %7s\n' "standby/$name" "$(du -h "standby/$name.mp4" | cut -f1)"
done
