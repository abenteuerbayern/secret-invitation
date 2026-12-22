# Secret invitation: five trails

A short puzzle for five people. Each person scans their own card, solves one clue, and keeps a puzzle piece. Only when everyone is together does the host card open the last door. Behind it is the invitation.

The pages are in English and built for a phone. Search engines are asked not to index them.

The host page `host.html` stays off the public site, so the answer key is not sitting on a guessable address. Use it locally.

Live site: https://abenteuerbayern.github.io/secret-invitation/

## How it runs

1. Trails 1 to 4 each solve one word: Secret, Illuminati, Door, Ingolstadt. Trail 5 has no question. That card holds the last puzzle piece.
2. The host opens `together.html` together with everyone.
3. The four words must match. Then the five pieces are dragged together on the board until the picture is whole.
4. `reveal.html` opens with the invitation and the booking.

Anyone who opens `reveal.html` directly does not see the surprise. Progress lives only in the browser of the device used for the finale.

## Look at it locally

```bash
cd escape_room_qr_puzzle
python3 -m http.server 8765
```

Then open `http://127.0.0.1:8765/host.html`. The host page links every trail.

## QR codes

A QR code needs an address the guests' phones can reach. `127.0.0.1` is not enough for that.

```bash
python3 -m pip install "qrcode[pil]"
python3 prepare.py https://abenteuerbayern.github.io/secret-invitation
```

The six PNG files then land in `qr-codes/`. Print:

- `print-cards.html` for the five guest cards
- `print-host.html` for the card that stays with the host

If the address changes, run `prepare.py` again and reprint the cards.

## Before you give it away

- On the host page, clear progress on the test device.
- Check whether the booking confirmation in `assets/ticket-preview.jpg` is the right booking, and that it shows nothing private the guests should not see.
- Date and time are not in the puzzle. They are on the booking.
- Put the site online only when the invitation is really going out. Anyone who scans a code or knows the link can open it.

## Files

- `index.html` starting page, no spoiler
- `pages/person-1.html` to `person-5.html` the five trails
- `together.html` four words, then the drag-together puzzle
- `reveal.html` the invitation, locked until the puzzle is laid
- `host.html` host only
- `prepare.py` creates the QR codes
- `make_pieces.py` cuts the eye artwork into the five jigsaw pieces
- `print/invitation-cards.pdf` the printable cards
