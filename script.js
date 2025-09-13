const { jsPDF } = window.jspdf;
let products = [];
let subtotal = 0;
let html5QrCode = null;
let db = {};

// Load DB from db.json
fetch("db.json")
  .then(response => response.json())
  .then(data => {
    data.forEach(item => {
      db[item.product_code.toUpperCase()] = {
        name: item.name,
        price: item.price
      };
    });
    console.log("Database loaded", db);
  })
  .catch(err => console.error("DB load error:", err));

// Add product
function addProduct(codeInput) {
  const code = (codeInput || document.getElementById("productCode").value).trim().toUpperCase();
  if (!code) return;

  if (!db[code]) {
    alert("❌ Product not found!");
    return;
  }

  const product = db[code];
  products.push({ code, ...product });

  renderProducts();
  document.getElementById("productCode").value = "";
}

// Render product table
function renderProducts() {
  const table = document.getElementById("productTable");
  table.innerHTML = `<tr>
    <th>Product Code</th>
    <th>Product Name</th>
    <th>Price</th>
    <th>Action</th>
  </tr>`;

  products.forEach((p, index) => {
    table.innerHTML += `<tr>
      <td>${p.code}</td>
      <td>${p.name}</td>
      <td>${p.price}</td>
      <td><button onclick="deleteProduct(${index})">❌ Delete</button></td>
    </tr>`;
  });
}

// Delete product by index
function deleteProduct(index) {
  products.splice(index, 1); // remove only the selected item
  renderProducts();
}

// Subtotal
function calculateSubtotal() {
  subtotal = products.reduce((sum, p) => sum + p.price, 0);
  document.getElementById("subtotalDisplay").textContent = `Subtotal: ${subtotal}`;
  document.getElementById("chargesSection").classList.remove("hidden");
  document.getElementById("generateSection").classList.remove("hidden");

  if (html5QrCode) {
    html5QrCode.stop().then(() => {
      document.getElementById("reader").style.display = "none";
      html5QrCode = null;
    }).catch(err => console.warn("Scanner stop error:", err));
  }
}

// PDF & Send
document.getElementById("generateBtn").addEventListener("click", () => {
  const shopName = document.getElementById("shopName").value || "ABC Shop";
  const shopAddress = document.getElementById("shopAddress").value || "………Address……………..";
  const shopContact = document.getElementById("shopContact").value || "Contact";

  const customerName = document.getElementById("customerName").value;
  const customerContact = document.getElementById("customerContact").value;
  const dateTime = new Date().toLocaleString();

  const vatPercent = parseFloat(document.getElementById("vat").value) || 0;
  const vatAmount = (subtotal * vatPercent / 100).toFixed(2);

  let otherChargesText = document.getElementById("otherCharges").value;
  let otherChargesList = [];
  let otherChargesTotal = 0;
  if (otherChargesText) {
    otherChargesText.split(",").forEach(entry => {
      let [key, value] = entry.split(":");
      if (key && value) {
        otherChargesList.push({ key: key.trim(), value: parseFloat(value.trim()) || 0 });
        otherChargesTotal += parseFloat(value.trim()) || 0;
      }
    });
  }

  const grandTotal = (subtotal + parseFloat(vatAmount) + otherChargesTotal).toFixed(2);

  // Proper bill printer size (80mm width)
  const doc = new jsPDF({ unit: 'mm', format: [80, 200 + products.length*10] });
  let y = 10;

  doc.setFontSize(12);
  doc.text(shopName, 40, y, { align: 'center' });
  y += 6;
  doc.setFontSize(8);
  doc.text(shopAddress, 40, y, { align: 'center' });
  y += 4;
  doc.text("Contact: " + shopContact, 40, y, { align: 'center' });
  y += 6;

  doc.line(5, y, 75, y); y += 4;
  doc.text(`Customer: ${customerName}`, 5, y); y += 4;
  doc.text(`Contact: ${customerContact}`, 5, y); y += 4;
  doc.text(`Date: ${dateTime}`, 5, y); y += 6;
  doc.line(5, y, 75, y); y += 4;

  doc.text("Code", 5, y);
  doc.text("Name", 25, y);
  doc.text("Price", 65, y);
  y += 4; doc.line(5, y, 75, y); y += 4;

  products.forEach(p => {
    doc.text(p.code, 5, y);
    doc.text(p.name, 25, y);
    doc.text(p.price.toString(), 65, y);
    y += 6;
  });

  doc.line(5, y, 75, y); y += 4;
  doc.text(`Subtotal: ${subtotal}`, 5, y); y += 4;
  doc.text(`VAT (${vatPercent}%): ${vatAmount}`, 5, y); y += 4;
  otherChargesList.forEach(c => { doc.text(`${c.key}: ${c.value}`, 5, y); y += 4; });
  doc.text(`Grand Total: ${grandTotal}`, 5, y); y += 6;
  doc.line(5, y, 75, y); y += 4;

  doc.setFontSize(8);
  doc.text("Thanks for shopping with us", 40, y, { align: 'center' }); y += 4;
  doc.text("Powered by Epic Byte Studio", 40, y, { align: 'center' });

  doc.save("bill.pdf");

  const billData = `
Shop: ${shopName}, ${shopAddress}, ${shopContact}
Customer: ${customerName}, ${customerContact}
Date: ${dateTime}
Products: ${JSON.stringify(products)}
Subtotal: ${subtotal}
VAT (${vatPercent}%): ${vatAmount}
Other: ${JSON.stringify(otherChargesList)}
Grand Total: ${grandTotal}
`;

  const form = document.getElementById("hiddenForm");
  document.getElementById("billData").value = billData;
  form.submit(); // stays on same page and submits without captcha
});

// Barcode Scan
function startScan() {
  document.getElementById("reader").style.display = "block";
  html5QrCode = new Html5Qrcode("reader");
  html5QrCode.start(
    { facingMode: "environment" },
    { fps: 10, qrbox: 250 },
    (decodedText) => { addProduct(decodedText); },
    (error) => {}
  ).catch(err => { alert("Camera error: " + err); });
}
