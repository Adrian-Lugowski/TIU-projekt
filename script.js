// script.js

// 1. Pobieramy stan z localStorage lub tworzymy pusty obiekt
let currentBuild = JSON.parse(localStorage.getItem('pcMasterBuild')) || {
    cpu: null,
    gpu: null,
    ram: null,
    mobo: null,
    storage: null
};

let totalPrice = 0;

document.addEventListener('DOMContentLoaded', () => {
    calculateTotal(); // Przelicz cenę na starcie
    updateUI();       // Zaktualizuj pasek dolny (jeśli jesteśmy w konfiguratorze)

    // Jeśli jesteśmy na stronie konfiguratora (szukamy kontenera produktów)
    if (document.getElementById('products-container')) {
        loadProducts();
    }

    // Jeśli jesteśmy na stronie podsumowania (szukamy tabeli zestawu)
    if (document.getElementById('summary-table-body')) {
        loadSummaryPage();
    }
});

function calculateTotal() {
    totalPrice = 0;
    for (const key in currentBuild) {
        if (currentBuild[key]) {
            totalPrice += currentBuild[key].price;
        }
    }
}

async function loadProducts() {
    const container = document.getElementById('products-container');
    try {
        const response = await fetch('api_products.php');
        if (!response.ok) throw new Error(`Błąd HTTP: ${response.status}`);
        const products = await response.json();

        if (products.length > 0) container.innerHTML = '';
        else { container.innerHTML = '<p>Brak produktów.</p>'; return; }

        products.forEach(product => {
            let catCode = 'other';
            const catName = product.category_name.toLowerCase();
            if(catName.includes('karty graficzne')) catCode = 'gpu';
            else if(catName.includes('procesory')) catCode = 'cpu';
            else if(catName.includes('pamięć ram')) catCode = 'ram';
            else if(catName.includes('płyty główne')) catCode = 'mobo';
            else if(catName.includes('dyski')) catCode = 'storage';

            const imgSrc = product.image_url ? product.image_url : 'images/placeholder.png';

            // Sprawdź czy ten produkt jest już wybrany, żeby zmienić przycisk
            const isSelected = currentBuild[catCode] && currentBuild[catCode].name === product.name;
            const btnText = isSelected ? 'Wybrano' : 'Wybierz do zestawu';
            const btnClass = isSelected ? 'btn-add selected' : 'btn-add';

            const card = document.createElement('article');
            card.className = 'product-card';
            card.innerHTML = `
                <img src="${imgSrc}" alt="${product.name}" class="product-image" onerror="this.src='https://via.placeholder.com/250x150?text=Brak+Zdjecia'">
                <h2 class="product-title">${product.name}</h2>
                <div class="product-specs">${product.specifications}</div>
                <div class="product-price">${parseFloat(product.price).toFixed(2)} zł</div>
                <button class="${btnClass}" onclick="addToBuild('${escapeHtml(product.name)}', ${product.price}, '${catCode}', this)">
                    ${btnText}
                </button>
            `;
            container.appendChild(card);
        });

    } catch (error) {
        console.error('Błąd:', error);
        container.innerHTML = `<p style="color: red;">Nie udało się połączyć z bazą danych.</p>`;
    }
}

function addToBuild(name, price, category, btnElement) {
    price = parseFloat(price);
    
    // Zapisz do obiektu
    currentBuild[category] = { name: name, price: price };
    
    // Zapisz do localStorage (trwałe dane)
    localStorage.setItem('pcMasterBuild', JSON.stringify(currentBuild));
    
    // Odśwież widok
    calculateTotal();
    updateUI();

    // Reset wizualny przycisków w tej kategorii (opcjonalne, proste UX)
    // W pełnej aplikacji odświeżylibyśmy grid, tutaj zmieniamy tylko tekst klikniętego
    if(btnElement) {
        const allBtns = document.querySelectorAll('.btn-add');
        allBtns.forEach(b => {
            if (b !== btnElement && b.innerText === 'Wybrano') {
                 // To uproszczenie, w idealnym świecie sprawdzalibyśmy kategorię przycisku
                 // ale tutaj wystarczy informacja zwrotna dla usera
            }
        });
        btnElement.innerText = "Wybrano";
        btnElement.classList.add('selected');
    }
}

function updateUI() {
    const buildList = document.getElementById('build-list');
    const totalCostEl = document.getElementById('total-cost');
    const headerSummary = document.getElementById('build-summary');
    const buildPanel = document.getElementById('build-panel');

    // Jeśli tych elementów nie ma (np. jesteśmy na innej stronie), przerwij
    if (!buildList || !totalCostEl) return;

    buildList.innerHTML = '';
    let hasItems = false;

    for (const [key, part] of Object.entries(currentBuild)) {
        if (part) {
            hasItems = true;
            const li = document.createElement('li');
            li.innerHTML = `<strong>${key.toUpperCase()}:</strong> ${part.name}`;
            buildList.appendChild(li);
        }
    }

    const formattedPrice = totalPrice.toFixed(2);
    totalCostEl.textContent = formattedPrice;
    if(headerSummary) headerSummary.textContent = `Twój Zestaw (${formattedPrice} zł)`;

    if (hasItems) buildPanel.classList.add('active');
}

/**
 * Funkcja dla nowej strony "Twój Zestaw" (zestaw.html)
 */
function loadSummaryPage() {
    const tbody = document.getElementById('summary-table-body');
    const totalEl = document.getElementById('summary-total');
    tbody.innerHTML = '';

    let hasItems = false;
    
    // Tłumaczenie kluczy na polski
    const labels = {
        cpu: 'Procesor',
        gpu: 'Karta Graficzna',
        mobo: 'Płyta Główna',
        ram: 'Pamięć RAM',
        storage: 'Dysk'
    };

    for (const [key, part] of Object.entries(currentBuild)) {
        if (part) {
            hasItems = true;
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${labels[key] || key}</td>
                <td>${part.name}</td>
                <td>${part.price.toFixed(2)} zł</td>
                <td><button class="btn-remove" onclick="removeFromBuild('${key}')">Usuń</button></td>
            `;
            tbody.appendChild(row);
        }
    }

    if (!hasItems) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center">Twój koszyk jest pusty. <a href="index.html">Wróć do konfiguratora</a>.</td></tr>';
    }

    totalEl.textContent = totalPrice.toFixed(2) + ' zł';
}

function removeFromBuild(category) {
    currentBuild[category] = null;
    localStorage.setItem('pcMasterBuild', JSON.stringify(currentBuild));
    calculateTotal();
    loadSummaryPage(); // Odśwież tabelę
}

function escapeHtml(text) {
    if (!text) return text;
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}