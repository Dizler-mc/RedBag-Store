Red|Bag Software Store — login fix

Tuzatish: routes/auth.js ichidagi login SQL so‘rovi email va username ni LOWER() bilan solishtiradi. Endi DR_Dizler_ kabi username lar katta-kichik harf farqisiz ishlaydi.

O‘rnatish:
1. ZIP ichidagi Red|Bag dastur papkasini oching.
2. Ichidagi fayllarni mavjud loyihangizga ko‘chiring va ustidan yozishga rozilik bering.
3. O‘z loyihangizdagi .env faylini saqlab qoling — bu ZIP ichida ataylab yo‘q.
4. PowerShell’da npm test, keyin serverni qayta ishga tushiring: npm start.
5. http://localhost:3001/admin/dashboard.html sahifasida OWNER username yoki email bilan kiring.

Eslatma: node_modules ZIPga kiritilmagan; mavjud loyihangizdagi node_modules o‘z joyida qoladi.
