# sonarium jam

sonarium jam is the remote control server from nuclear, kept in this
fork. it serves a small web app and an http api, and lets you control
sonarium from any browser on your local network. phone in the kitchen,
player in the pocket. or the other way around.

## how to enable

1. settings, integrations, jam, enable it
2. the settings page shows the remote url and the api url. there is
   also a qr code button in the top bar once it is on
3. open that url on another device in the same network

the server binds one of the ports 4120 to 4129. the remote talks to
the api and stays in sync over server sent events on /api/events.

## what it can do

from the browser you get

- play, pause, seek, next, previous, volume
- shuffle and repeat
- queue: add, remove, jump to, clear
- search and add results to the queue
- lyrics for the current track
- favorites and save queue as playlist
- a few settings like theme and language

## limits and risks

- no authentication today. anyone on your network who can reach the
  port controls your player and can read your queue and playlists
- it is not just a listener. it can change settings and navigate the
  app
- the ip filter keeps public addresses out but a hostile device on the
  same wifi is inside that boundary
- so: do not enable it on public wifi. cafe, airport, hotel, do not.
  enable at home, disable after
- it is off by default and the server process does not exist until you
  turn it on

if you want this to become an authenticated feature it is on the
[[roadmap]]. no date promised.
