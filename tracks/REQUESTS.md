# Track хоорондын хүсэлт

Бусдын эзэмшлийн файлд өөрчлөлт хэрэгтэй бол өөрөө засахгүй, энд 1 мөр нэм. Хариуцагч track шийдээд мөрийг `[x]` болгоно.
Формат: `- [ ] [track N → track M] юу хэрэгтэй, яагаад`

- [ ] [track 3 → track 1] `css/` дотор ирцийн QR хэсгийн responsive засвар хэрэгтэй (жишээ)
- [ ] [track 2 → track 1] `js/util.js` ICONS-д `qrphone` дүрс нэмэх (шинэ "QR ирц (утас)" цэс одоо дүрсгүй харагдана)
- [ ] [track 2 → track 3] `attendance.js`-ийн "Камераар уншуулах" хэсгийг хүсвэл `/api/qr` + `scan.html` (t2) руу холбож болно — давхардлыг pitch-ийн өмнө хамт шийдье
- [ ] [track 2 → track 1] Зүүн цэсийн rail загвар, Нүүр/Зар/Профайлын CSS одоогоор `js/ext/t2-shell.js`, `js/ext/t2.js` дотор `<style>`-оор. Track 1 хүсвэл `css/t2.css` болгож, ICONS-д `hub/ads/profile/qrphone` нэмнэ
- [ ] [track 2 → track 3] `attendance.js`-ийн QR нь `ISMD|<id>|<token>` текст тул утасны камер Google хайлт хийдэг. Багшийн цэсэнд одоогоор t2-ийн "Ирц (QR)" (URL, `/api/qr`) үндсэн, хуучин нь "Ирц (demo)" нэртэй (registry-д). Хүсвэл QR-г URL болгох эсвэл t2 руу нэгтгэе
