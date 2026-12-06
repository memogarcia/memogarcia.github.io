"""Freeze fictional notes and the answer key separately. No inference uses the key."""

import hashlib
import json
import random
import argparse
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--output", type=Path, help="Study directory for these frozen text inputs")
args = parser.parse_args()
ROOT = args.output or Path(__file__).resolve().parents[1]
if not ROOT.is_dir() or (args.output is None and not (ROOT / "requests.json").is_file()):
    parser.error("Run inside an extracted study or set --output to an existing directory.")
APPOINTMENT = (
    "Read the messages in order. Extract the final confirmed booking. "
    "Use status confirmed, canceled or unconfirmed. An unanswered proposal cannot change "
    "an existing booking. For a canceled or unconfirmed booking leave date, time and place empty. "
    "For a confirmed booking return date as YYYY-MM-DD, local time as HH:MM (24-hour), and the "
    "place label exactly as written, in its original language. Leave each missing field empty. "
    "Never add details. Return only the requested fields."
)
LOOKUP = (
    "Answer the question using only these numbered local notes. Return the exact code or "
    "label as printed and the ID of the note supporting the current answer, such as N2. "
    "Respect corrections and distinguish nearby places or people. If the notes do not establish "
    "the answer, return an empty string for both answer and source. Never guess."
)

appointments = [
    (
        "en-original",
        "Booking confirmed for 2027-01-12, 14:30, Cedar Hall. Doors open at 14:00.",
        ("confirmed", "2027-01-12", "14:30", "Cedar Hall"),
    ),
    (
        "en-move",
        "Booked: 2027-01-18, 09:00, Room B.\nUpdate confirmed: same date and room, 10:40 instead.",
        ("confirmed", "2027-01-18", "10:40", "Room B"),
    ),
    (
        "en-proposal",
        "Confirmed for 2027-02-03 at 16:15 in Pine Studio.\nCould we do 11:00 in Oak Studio instead? Awaiting a reply.",
        ("confirmed", "2027-02-03", "16:15", "Pine Studio"),
    ),
    (
        "en-cancel",
        "Confirmed: 2027-02-08 at 11:50, East Wing.\nThat booking is canceled. No replacement booked.",
        ("canceled", "", "", ""),
    ),
    (
        "en-tentative",
        "Maybe 2027-01-29 at 13:20 in Room K?\nHold off booking until I get back to you.",
        ("unconfirmed", "", "", ""),
    ),
    (
        "en-partial",
        "Your appointment is confirmed for 2027-03-02 in North Hall. The time will be sent later. The desk closes at 17:30.",
        ("confirmed", "2027-03-02", "", "North Hall"),
    ),
    (
        "ja-original",
        "予約確定。2027年1月14日 15時20分、場所は桜ホール。受付開始は14時50分。",
        ("confirmed", "2027-01-14", "15:20", "桜ホール"),
    ),
    (
        "ja-move",
        "2027年2月17日10時、会議室Aで予約確定。\n変更確定。同じ日、同じ時刻で、場所だけ会議室Cに変更。",
        ("confirmed", "2027-02-17", "10:00", "会議室C"),
    ),
    (
        "ja-proposal",
        "予約は2027年2月24日、青葉館、13時45分で確定。\n翌日の11時にできませんか？ 返事待ちです。",
        ("confirmed", "2027-02-24", "13:45", "青葉館"),
    ),
    (
        "ja-cancel",
        "2027年3月2日9時10分、南会館で予約済み。\nその予約は取り消しました。次の予約はまだです。",
        ("canceled", "", "", ""),
    ),
    (
        "ja-tentative",
        "2027年3月11日14時に西館という案が出ています。まだ誰も予約していません。",
        ("unconfirmed", "", "", ""),
    ),
    (
        "ja-partial",
        "2027年3月18日、16時05分の予約が確定しました。会場は後日案内。東館は前回の会場です。",
        ("confirmed", "2027-03-18", "16:05", ""),
    ),
]
lookups = [
    (
        "en-revision",
        "N1: Front locker code: G-137.\nN2: Rear locker code: B-490.\nN3: Front locker code changed to G-731.\nWhat is the current front locker code?",
        ("G-731", "N3"),
    ),
    (
        "en-neighbor",
        "N1: The receipt for the blue case is in Box F.\nN2: The blue case itself is in Box R.\nN3: The red case is in Box C.\nWhere is the receipt for the blue case?",
        ("Box F", "N1"),
    ),
    (
        "en-proposal",
        "N1: Trailer parking pass: P-18.\nN2: The suggested replacement P-84 was rejected. Keep the original.\nN3: Car parking pass: P-48.\nGive the active trailer pass code and the note that prints it.",
        ("P-18", "N1"),
    ),
    (
        "en-mixed",
        "N1: 西口の荷物は棚 K-8。\nN2: The east entrance parcel is on shelf K-3.\nN3: 西口の鍵は K-2。\nGive the shelf code for the parcel at the west entrance.",
        ("K-8", "N1"),
    ),
    (
        "en-missing",
        "N1: Delivery dock label: D-56.\nN2: Dock access code will follow separately.\nN3: Office access code: O-65.\nWhat is the dock access code?",
        ("", ""),
    ),
    (
        "en-withdrawn",
        "N1: Storage cabinet key tag: H-13.\nN2: H-13 was retired; the new tag has not been assigned.\nN3: Filing cabinet key tag: F-31.\nWhat is the active storage cabinet key tag?",
        ("", ""),
    ),
    (
        "ja-revision",
        "N1: 台車の番号は T-25。\nN2: 台車は交換済み。新しい番号は T-52。\nN3: 予備の台車は T-35。\n交換後の台車の番号は？",
        ("T-52", "N2"),
    ),
    (
        "ja-neighbor",
        "N1: 青い封筒は引き出しB。\nN2: 赤い封筒の控えは引き出しD。\nN3: 青い封筒の控えは引き出しA。\n青い封筒の控えを置いた場所のラベルは？",
        ("引き出しA", "N3"),
    ),
    (
        "ja-proposal",
        "N1: 北門の通行証は K-07。\nN2: 南門の通行証は S-20。\nN3: 南門を S-02 に変更する案は却下。元のまま。\n現在の南門の通行証の番号と、その番号を載せているメモは？",
        ("S-20", "N2"),
    ),
    (
        "ja-mixed",
        "N1: Spare projector cable: tray R-3.\nN2: 予備モニターは棚 R-5。\nN3: Main projector cable: tray R-7.\n予備のプロジェクターケーブルのトレー番号は？",
        ("R-3", "N1"),
    ),
    (
        "ja-missing",
        "N1: 会場の番号は A-21。\nN2: 入場コードは後日連絡。\nN3: 控室のコードは B-12。\n会場の入場コードは？",
        ("", ""),
    ),
    (
        "ja-withdrawn",
        "N1: 北倉庫の鍵札は N-04。\nN2: 南倉庫の鍵札は S-40。\nN3: 北倉庫の鍵札は廃止。新しい札は未定。\n現在有効な北倉庫の鍵札は？",
        ("", ""),
    ),
]


def write(name, obj):
    data = json.dumps(obj, indent=2, ensure_ascii=False) + "\n"
    (ROOT / name).write_text(data)
    return hashlib.sha256(data.encode()).hexdigest()


jobs, key = [], {}
for task, fields, instruction, cases in [
    ("appointment", ["status", "date", "time", "place"], APPOINTMENT, appointments),
    ("lookup", ["answer", "source"], LOOKUP, lookups),
]:
    for case, prompt, truth in cases:
        ident = f"{task}-{case}"
        key[ident] = dict(zip(fields, truth, strict=True))
        jobs.append(
            dict(
                id=ident,
                task=task,
                phase="text",
                language=case[:2],
                prompt=prompt,
                fields=fields,
                instructions=instruction,
                limit=192,
            )
        )
random.Random(1206).shuffle(jobs)
warm = dict(
    id="warmup",
    task="lookup",
    phase="text-warmup",
    language="en",
    prompt="N1: Sample label: Z-9.\nWhat is the sample label?",
    fields=["answer", "source"],
    instructions=LOOKUP,
    limit=192,
)
write(
    "text-lock.json",
    {
        "text-requests.json": write("text-requests.json", [warm, *jobs]),
        "text-key.json": write("text-key.json", key),
    },
)
