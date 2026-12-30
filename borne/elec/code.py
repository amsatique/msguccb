# Raspberry Pi Pico, CircuitPython : 13 touches, une broche chacune (GP2 à GP14, l'autre patte à la masse), un voyant WS2812 par touche.
# 0 à 2 ACTION des machines ; 3, 4 Appuis ; 5 pause ; 6 valider ; 7 à 10 postures ; 11 capacité ; 12 Renfort.
# Vers le PC : « + 7 » enfoncée, « - 7 » relâchée. Depuis le PC : « L 7 255 160 0 » allume le voyant 7 ; « I 1 » allume l'infrarouge.
import board, digitalio, keypad, neopixel_write, usb_cdc

touches = keypad.Keys(tuple(getattr(board, "GP%d" % n) for n in range(2, 15)), value_when_pressed=False, pull=True)
sortie = digitalio.DigitalInOut(board.GP16); sortie.direction = digitalio.Direction.OUTPUT
ir = digitalio.DigitalInOut(board.GP18); ir.direction = digitalio.Direction.OUTPUT
voyants, change, recu, pc = bytearray([6, 6, 6] * 13), True, b"", usb_cdc.data
pc.timeout = 0; pc.write_timeout = 0.01
while True:
    e = touches.events.get()
    if e: pc.write(b"%s %d\n" % (b"+" if e.pressed else b"-", e.key_number))
    if pc.in_waiting:
        recu += pc.read(pc.in_waiting); *lignes, recu = recu.split(b"\n"); recu = recu[-40:]
        for l in lignes:
            try:
                q = l.split()
                if len(q) == 2 and q[0] == b"I": ir.value = int(q[1]) > 0; continue
                k, n, r, v, b = q; n = int(n)
                if k == b"L" and 0 <= n < 13: voyants[n * 3:n * 3 + 3] = bytes((int(v) // 4, int(r) // 4, int(b) // 4)); change = True  # vert, rouge, bleu ; au quart, pour tenir sur un seul câble
            except ValueError: pass
    if change: neopixel_write.neopixel_write(sortie, voyants); change = False
