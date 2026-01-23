let currentBuild = JSON.parse(localStorage.getItem('pcMasterBuild')) || {
    cpu: null,
    gpu: null,
    ram: null,
    mobo: null,
    storage: null,
    psu: null,
    case: null
};

let totalPrice = 0;
let allProductsData = []; 

document.addEventListener('DOMContentLoaded', () => {
    calculateTotal(); 
    updateUI();       

    if (document.getElementById('products-container')) {
        loadFiltersAndProducts();
    }

    if (document.getElementById('summary-table-body')) {
        loadSummaryPage();
    }

    if (document.getElementById('featured-products')) {
        loadFeaturedProducts();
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

async function loadFiltersAndProducts() {
    const container = document.getElementById('products-container');
    
    try {
        const filtersResponse = await fetch('api_filters.php');
        if (!filtersResponse.ok) throw new Error('Błąd pobierania filtrów');
        const filtersData = await filtersResponse.json();
        
        generateFiltersHTML(filtersData.categories, 'filters-categories', 'category');
        generateFiltersHTML(filtersData.producers, 'filters-producers', 'brand');

        const productsResponse = await fetch('api_products.php');
        if (!productsResponse.ok) throw new Error('Błąd pobierania produktów');
        const rawProducts = await productsResponse.json();

        allProductsData = rawProducts.map(product => processProductData(product));

        setupFilters(); 
        applyFilters(); 

    } catch (error) {
        console.error('Błąd:', error);
        if(container) container.innerHTML = `<p style="color: red; text-align:center;">Nie udało się połączyć z bazą danych.</p>`;
    }
}

function processProductData(product) {
    let catCode = 'other';
    const cid = parseInt(product.category_id);
    
    if (cid === 1) catCode = 'gpu';      
    else if (cid === 2) catCode = 'cpu'; 
    else if (cid === 3) catCode = 'ram'; 
    else if (cid === 4) catCode = 'storage'; 
    else if (cid === 5) catCode = 'mobo'; 
    else if (cid === 6) catCode = 'psu';
    else if (cid === 7) catCode = 'case';
    
    return { 
        ...product, 
        catCode: catCode, 
        price: parseFloat(product.price),
        category_id: parseInt(product.category_id),
        producers_id: parseInt(product.producers_id)
    };
}

function generateFiltersHTML(items, containerId, inputName) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    container.innerHTML = ''; 

    items.forEach(item => {
        const label = document.createElement('label');
        label.innerHTML = `
            <input type="checkbox" name="${inputName}" value="${item.id}"> ${item.name}
        `;
        container.appendChild(label);
    });
}

function setupFilters() {
    const aside = document.querySelector('aside');
    if (aside) {
        aside.addEventListener('change', (e) => {
            if (e.target.tagName === 'INPUT') {
                applyFilters();
            }
        });
        const priceRange = document.getElementById('price-range');
        if (priceRange) {
            priceRange.addEventListener('input', (e) => {
                e.target.nextElementSibling.value = e.target.value + ' zł';
            });
            priceRange.addEventListener('change', applyFilters);
        }
    }

    const searchInput = document.getElementById('site-search');
    if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
    }
}

function applyFilters() {
    const checkedCategoryIds = Array.from(document.querySelectorAll('input[name="category"]:checked'))
                                    .map(cb => parseInt(cb.value));

    const checkedProducerIds = Array.from(document.querySelectorAll('input[name="brand"]:checked'))
                                    .map(cb => parseInt(cb.value));

    const maxPriceInput = document.getElementById('price-range');
    const maxPrice = maxPriceInput ? parseFloat(maxPriceInput.value) : 100000;
    
    const searchInput = document.getElementById('site-search');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';

    const filteredProducts = allProductsData.filter(product => {
        const categoryMatch = checkedCategoryIds.length === 0 || checkedCategoryIds.includes(product.category_id);
        const brandMatch = checkedProducerIds.length === 0 || checkedProducerIds.includes(product.producers_id);
        const priceMatch = product.price <= maxPrice;
        const searchMatch = product.name.toLowerCase().includes(searchTerm);

        return categoryMatch && brandMatch && priceMatch && searchMatch;
    });

    renderProducts(filteredProducts);
}

function renderProducts(productsToRender) {
    const container = document.getElementById('products-container');
    if (!container) return;
    
    container.innerHTML = '';

    if (productsToRender.length === 0) {
        container.innerHTML = '<p style="padding: 20px; grid-column: 1/-1; text-align: center;">Brak produktów spełniających kryteria.</p>';
        return;
    }

    productsToRender.forEach(product => {
        const imgSrc = product.image_url ? product.image_url : 'images/placeholder.png';
        const isSelected = currentBuild[product.catCode] && currentBuild[product.catCode].name === product.name;
        
        const btnText = isSelected ? 'Usuń z zestawu' : 'Wybierz do zestawu';
        const btnClass = isSelected ? 'btn-add selected' : 'btn-add';
        
        const btnAction = isSelected 
            ? `onclick="removeFromBuild('${product.catCode}')"` 
            : `onclick="addToBuild('${escapeHtml(product.name)}', ${product.price}, '${product.catCode}', this)"`;

        const card = document.createElement('article');
        card.className = 'product-card';
        card.innerHTML = `
            <img src="${imgSrc}" alt="${product.name}" class="product-image" onerror="this.src='https://via.placeholder.com/250x150?text=Brak+Zdjecia'">
            <h2 class="product-title">${product.name}</h2>
            <div class="product-specs">${product.specifications}</div>
            <div class="product-price">${product.price.toFixed(2)} zł</div>
            <button class="${btnClass}" ${btnAction}>
                ${btnText}
            </button>
        `;
        container.appendChild(card);
    });
}

function addToBuild(name, price, category, btnElement) {
    if (category === 'other') {
        alert("Ten produkt nie pasuje do głównej konfiguracji (nieznana kategoria).");
        return;
    }
    
    price = parseFloat(price);
    currentBuild[category] = { name: name, price: price };
    
    localStorage.setItem('pcMasterBuild', JSON.stringify(currentBuild));
    calculateTotal();
    updateUI();
    applyFilters(); 
}

function updateUI() {
    const buildList = document.getElementById('build-list');
    const totalCostEl = document.getElementById('total-cost');
    const headerSummary = document.getElementById('build-summary'); 
    const buildPanel = document.getElementById('build-panel');

    if (!buildList || !totalCostEl) return;

    buildList.innerHTML = '';
    let hasItems = false;

    const labels = {
        cpu: 'CPU',
        gpu: 'GPU',
        mobo: 'MOBO',
        ram: 'RAM',
        storage: 'SSD',
        psu: 'Zasilacz',
        case: 'Obudowa'
    };

    for (const [key, part] of Object.entries(currentBuild)) {
        if (part) {
            hasItems = true;
            const li = document.createElement('li');
            const label = labels[key] || key.toUpperCase();
            li.innerHTML = `<strong>${label}:</strong> ${part.name}`;
            buildList.appendChild(li);
        }
    }

    const formattedPrice = totalPrice.toFixed(2);
    totalCostEl.textContent = formattedPrice;
    if(headerSummary) headerSummary.textContent = `Twój Zestaw (${formattedPrice} zł)`;

    if (hasItems) buildPanel.classList.add('active');
    else buildPanel.classList.remove('active');
}

function loadSummaryPage() {
    const tbody = document.getElementById('summary-table-body');
    const totalEl = document.getElementById('summary-total');
    if (!tbody) return;
    
    tbody.innerHTML = '';

    let hasItems = false;
    
    const labels = {
        cpu: 'Procesor',
        gpu: 'Karta Graficzna',
        mobo: 'Płyta Główna',
        ram: 'Pamięć RAM',
        storage: 'Dysk SSD',
        psu: 'Zasilacz',
        case: 'Obudowa PC'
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

    if (totalEl) totalEl.textContent = totalPrice.toFixed(2) + ' zł';
}

function removeFromBuild(category) {
    currentBuild[category] = null;
    localStorage.setItem('pcMasterBuild', JSON.stringify(currentBuild));
    calculateTotal();
    
    updateUI();
    
    if (document.getElementById('products-container')) {
        applyFilters();
    }
    
    loadSummaryPage();
}


async function loadFeaturedProducts() {
    const container = document.getElementById('featured-products');
    
    try {
        const response = await fetch('api_products.php');
        if (!response.ok) throw new Error('Błąd pobierania produktów');
        const rawProducts = await response.json();

        const productsWithCodes = rawProducts.map(product => processProductData(product));

        const shuffled = productsWithCodes.sort(() => 0.5 - Math.random());
        
        const selected = shuffled.slice(0, 3);

        renderFeatured(selected);

    } catch (error) {
        console.error(error);
        if(container) container.innerHTML = '<p style="text-align:center">Nie udało się załadować polecanych produktów.</p>';
    }
}

function renderFeatured(products) {
    const container = document.getElementById('featured-products');
    if (!container) return;
    
    container.innerHTML = '';

    products.forEach(product => {
        const imgSrc = product.image_url ? product.image_url : 'images/placeholder.png';
        const isSelected = currentBuild[product.catCode] && currentBuild[product.catCode].name === product.name;
        
        const btnText = isSelected ? 'W zestawie' : 'Dodaj do zestawu';
        const btnClass = isSelected ? 'btn-add selected' : 'btn-add';
        
        const btnAction = isSelected 
            ? `onclick="window.location.href='index.html'"` 
            : `onclick="addToBuildFromHome('${escapeHtml(product.name)}', ${product.price}, '${product.catCode}')"`;

        const card = document.createElement('article');
        card.className = 'product-card';
        card.innerHTML = `
            <img src="${imgSrc}" alt="${product.name}" class="product-image" onerror="this.src='https://via.placeholder.com/250x150?text=Brak+Zdjecia'">
            <h2 class="product-title" style="font-size: 1rem;">${product.name}</h2>
            <div class="product-price">${product.price.toFixed(2)} zł</div>
            <button class="${btnClass}" ${btnAction}>
                ${btnText}
            </button>
        `;
        container.appendChild(card);
    });
}

function addToBuildFromHome(name, price, category) {
    if (category === 'other') {
        alert("Błąd kategorii.");
        return;
    }
    
    currentBuild[category] = { name: name, price: parseFloat(price) };
    localStorage.setItem('pcMasterBuild', JSON.stringify(currentBuild));
    calculateTotal();
    updateUI();
    
    loadFeaturedProducts(); 
    
    alert(`Dodano ${name} do Twojego zestawu!`);
}

function escapeHtml(text) {
    if (!text) return text;
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}