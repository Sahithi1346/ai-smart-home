const API_BASE = window.location.origin;

// Centralized State
const AppState = {
    selectedAlgo: "A*",
    activeTab: "action-plan",
    lastSearchResult: null,
    lastTreeData: null,
    lastCompareData: null,
    theme: localStorage.getItem('theme') || 'dark'
};

// DOM Elements
const themeToggle = document.getElementById('theme-toggle');
const runBtn = document.getElementById('run-btn');
const algoOptions = document.querySelectorAll('.algo-option');
const planContainer = document.getElementById('plan-container');
const searchStats = document.getElementById('search-stats');
const algoLabel = document.getElementById('algo-label');
const recommendationsList = document.getElementById('recommendations-list');
const utilityValDisplay = document.getElementById('utility-val');
const comfortStat = document.getElementById('comfort-stat');
const energyStat = document.getElementById('energy-stat');
const triggeredRulesCard = document.getElementById('triggered-rules-card');
const triggeredRulesList = document.getElementById('triggered-rules-list');
const weightedComfort = document.getElementById('weighted-comfort');
const energyPenalty = document.getElementById('energy-penalty');

// Initial Setup
document.documentElement.setAttribute('data-theme', AppState.theme);
updateThemeIcon();

// --- Core Functions ---

window.toggleTheme = function () {
    AppState.theme = AppState.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', AppState.theme);
    localStorage.setItem('theme', AppState.theme);
    updateThemeIcon();
};

function updateThemeIcon() {
    themeToggle.innerHTML = AppState.theme === 'dark' ? '<i class="ph ph-sun"></i>' : '<i class="ph ph-moon"></i>';
}

window.switchTab = function (tabId) {
    // Update UI
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.remove('active'));

    document.getElementById(`tab-${tabId}`).classList.add('active');
    document.getElementById(`${tabId}-panel`).classList.add('active');

    AppState.activeTab = tabId;

    // Lazy load or refresh data if needed
    if (tabId === 'state-tree' && AppState.lastTreeData) {
        renderTree(AppState.lastTreeData);
    }
    if (tabId === 'analytics' && AppState.lastSearchResult) {
        renderAnalytics(AppState.lastSearchResult);
    }
};

window.changeTemp = function (type, dir) {
    const display = document.getElementById(`${type}-temp-display`);
    let val = parseInt(display.textContent);
    val = dir === 'up' ? val + 1 : val - 1;
    val = Math.max(16, Math.min(40, val));
    display.textContent = `${val}°C`;

    onInputChange();
};

// Listen for select changes
document.querySelectorAll('.custom-select').forEach(select => {
    select.addEventListener('change', onInputChange);
});

function onInputChange() {
    updateInsights();
    // Clear previous search results but keep utility visible
    AppState.lastSearchResult = null;
    AppState.lastTreeData = null;
    AppState.lastCompareData = null;

    // Show utility results immediately (real-time feedback)
    const placeholder = document.getElementById('utility-placeholder');
    const results = document.getElementById('utility-results');
    if (placeholder) placeholder.style.display = 'none';
    if (results) results.style.display = 'block';
    
    // Calculate local utility as fallback/instant feedback
    updateUtility();
}

window.selectAlgo = function (opt, algo) {
    if (AppState.selectedAlgo === algo) return;

    algoOptions.forEach(o => o.classList.remove('active'));
    opt.classList.add('active');
    AppState.selectedAlgo = algo;

    // Update Heuristic Card immediately
    if (typeof updateHeuristicUI === 'function') updateHeuristicUI();

    // If we have existing results, re-run to update the view for the new algorithm
    if (AppState.lastSearchResult || AppState.lastTreeData) {
        console.log(`Auto-refreshing results for: ${algo}`);
        runSearch();
    }
};

function updateHeuristicUI() {
    const card = document.querySelector('.heuristic-card');
    if (!card) return;
    const formula = card.querySelector('.formula');
    const desc = card.querySelector('.formula-desc');
    const badges = card.querySelector('.badges');

    if (AppState.selectedAlgo === 'BFS') {
        formula.textContent = 'h(n) = 0';
        desc.textContent = 'Breadth-First Search exploration (ignores cost and heuristic).';
        if (badges) badges.style.opacity = '0.3';
    } else if (AppState.selectedAlgo === 'UCS') {
        formula.textContent = 'h(n) = 0';
        desc.textContent = 'Cost-based exploration (f = g). No heuristic applied.';
        if (badges) badges.style.opacity = '0.3';
    } else {
        formula.textContent = 'h(n) = estimated distance to goal';
        desc.textContent = '= |ΔTemp|/2 + ΔAC + ΔLight + ΔCurtain + ΔFan';
        if (badges) badges.style.opacity = '1';
    }
}

function getState(prefix) {
    return {
        temperature: parseInt(document.getElementById(`${prefix}-temp-display`).textContent),
        ac: document.getElementById(`${prefix}-ac`).value,
        light: document.getElementById(`${prefix}-light`).value,
        curtain: document.getElementById(`${prefix}-curtain`).value,
        fan: document.getElementById(`${prefix}-fan`).value,
        time: document.getElementById(`${prefix}-time`).value
    };
}

// --- API Interactions ---

window.runSearch = async function () {
    setLoading(true);
    const initial = getState('curr');
    const goal = getState('goal');

    try {
        const res = await fetch(`${API_BASE}/plan?algorithm=${encodeURIComponent(AppState.selectedAlgo)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initial_state: initial, goal_state: goal })
        });

        if (!res.ok) throw new Error((await res.json()).detail || "Search failed");

        const data = await res.json();
        AppState.lastSearchResult = data;
        
        // 1. Render Plan & Utility
        renderPlan(data);
        updateUtility();

        // 2. Fetch tree in background
        fetchTreeData(initial, goal);

        // 3. Update analytics if needed
        if (AppState.activeTab === 'analytics') renderAnalytics(data);

    } catch (err) {
        showToast(err.message);
        planContainer.innerHTML = `<div class="empty-placeholder">❌ ${err.message}</div>`;
    } finally {
        setLoading(false);
    }
};

async function fetchTreeData(initial, goal) {
    try {
        const res = await fetch(`${API_BASE}/tree?algorithm=${encodeURIComponent(AppState.selectedAlgo)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initial_state: initial, goal_state: goal })
        });
        const data = await res.json();
        AppState.lastTreeData = data;
        if (AppState.activeTab === 'state-tree') renderTree(data);
    } catch (err) {
        console.error("Tree fetch failed", err);
    }
}

window.runComparison = async function () {
    const tbody = document.getElementById('compare-tbody');
    tbody.innerHTML = '<tr><td colspan="7" class="text-center">🤖 Running benchmark...</td></tr>';

    const initial = getState('curr');
    const goal = getState('goal');

    try {
        const res = await fetch(`${API_BASE}/compare`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initial_state: initial, goal_state: goal })
        });
        const data = await res.json();
        AppState.lastCompareData = data;
        renderComparison(data);
    } catch (err) {
        showToast("Comparison failed");
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">❌ Benchmark failed</td></tr>';
    }
};

// --- Rendering Logic ---

function setLoading(isLoading) {
    runBtn.disabled = isLoading;
    runBtn.innerHTML = isLoading
        ? '<span class="icon">🤖</span> Planning...'
        : '<span class="icon">▶</span> Run Search';
}

function renderPlan(data) {
    const { plan, total_cost, nodes_expanded, algorithm, triggered_rules } = data;

    algoLabel.textContent = `(${algorithm})`;
    searchStats.innerHTML = `<span class="stat-cost">Cost: ${total_cost}</span> <span class="divider">|</span> <span class="stat-nodes">Nodes: ${nodes_expanded}</span>`;

    if (plan.length === 0) {
        planContainer.innerHTML = '<div class="plan-step goal-reached">Goal state already reached!</div>';
        triggeredRulesCard.style.display = 'none';
        return;
    }

    planContainer.innerHTML = plan.map((step, idx) => `
        <div class="plan-step" style="animation-delay: ${idx * 0.1}s">
            <div class="step-number">${idx + 1}</div>
            <div class="step-icon">${step.icon}</div>
            <div class="step-content">
                <div class="step-label">${step.action} <small>${step.description}</small></div>
            </div>
            <div class="step-cost">⚡ ${step.cost}</div>
        </div>
        ${idx < plan.length - 1 ? '<div class="step-divider">↓</div>' : ''}
    `).join('') + `
        <div class="step-divider">↓</div>
        <div class="plan-step goal-reached">
            <span class="icon">✅</span> Goal State Reached
        </div>
    `;

    // Triggered Rules
    if (triggeredRulesCard && triggeredRulesList) {
        if (triggered_rules && triggered_rules.length > 0) {
            triggeredRulesCard.style.display = 'block';
            triggeredRulesList.innerHTML = triggered_rules.map(r => `
                <li class="kb-item text-secondary">
                    <span style="color: #ff9800; font-weight: bold; margin-right: 10px;">${r.id}</span> IF ${r.condition} <span style="float: right; color: var(--accent-color);">${r.priority}</span><br>
                    &rarr; ${r.action}
                </li>
            `).join('');
        } else {
            triggeredRulesCard.style.display = 'none';
        }
    }
}

function renderComparison(data) {
    const tbody = document.getElementById('compare-tbody');
    const chart = document.getElementById('nodes-chart');

    const rows = Object.entries(data).map(([algo, stats]) => {
        const foundIcon = stats.found ? '<span class="status-check">✓</span>' : '<span class="status-cross">✗</span>';
        const efficiency = stats.nodes_expanded > 0 ? (stats.path_length / stats.nodes_expanded * 100).toFixed(1) + '%' : '-';

        return `
            <tr>
                <td><strong>${algo}</strong></td>
                <td>${foundIcon}</td>
                <td>${stats.path_length || '-'}</td>
                <td>${stats.total_cost || '-'}</td>
                <td>${stats.nodes_expanded}</td>
                <td>${stats.tree_size}</td>
                <td>${efficiency}</td>
            </tr>
        `;
    }).join('');

    tbody.innerHTML = rows;

    // Chart
    const maxNodes = Math.max(...Object.values(data).map(s => s.nodes_expanded));
    chart.innerHTML = Object.entries(data).map(([algo, stats]) => {
        const width = maxNodes > 0 ? (stats.nodes_expanded / maxNodes * 100) : 0;
        return `
            <div class="chart-row">
                <div class="chart-name">${algo}</div>
                <div class="chart-bar-bg">
                    <div class="chart-bar-fill" style="width: ${width}%"></div>
                </div>
                <div class="chart-value">${stats.nodes_expanded}</div>
            </div>
        `;
    }).join('');
}

function renderTree(data) {
    const svg = document.getElementById('tree-svg');
    const nodesCount = document.getElementById('tree-nodes-count');
    const { nodes } = data;

    if (nodesCount) nodesCount.textContent = nodes.length;
    if (!svg) return;
    svg.innerHTML = ''; // Clear previous

    if (!nodes || nodes.length === 0) return;

    const width = svg.clientWidth || 800;
    const height = 450;
    const padding = 60;

    // Use depth for horizontal layout in BFS, or g (cost) otherwise.
    const isBFS = AppState.selectedAlgo === 'BFS';
    const maxValX = Math.max(...nodes.map(n => isBFS ? (n.depth || 0) : n.g)) || 1;
    const maxH = Math.max(...nodes.map(n => n.h)) || 1;

    // To prevent overlap when multiple nodes have same X/Y, we add a spread
    const yBuckets = {}; // Tracks nodes at each X coordinate to spread them vertically

    const processedNodes = nodes.map((n, idx) => {
        const valX = isBFS ? (n.depth || 0) : n.g;
        const xPercent = valX / maxValX;

        // Spread logic for Y if H values match or to better fill the space
        const xPos = padding + xPercent * (width - 2 * padding);
        const yBase = padding + (n.h / maxH) * (height - 2 * padding);

        // Use a bucket key based on X to spread nodes at same depth/cost
        const bucketKey = Math.round(xPos);
        yBuckets[bucketKey] = (yBuckets[bucketKey] || 0) + 1;
        const jitterY = (yBuckets[bucketKey] * 12) - (n.h ? 0 : 30); // Offset based on density

        return {
            ...n,
            id: idx,
            x: xPos,
            y: Math.max(padding, Math.min(height - padding, yBase + (idx % 2 === 0 ? jitterY : -jitterY)))
        };
    });

    // Draw lines first (so they are below nodes)
    processedNodes.forEach(n => {
        if (n.parent) {
            // Find parent in the processed list
            const parent = processedNodes.find(p => JSON.stringify(p.state) === JSON.stringify(n.parent));
            if (parent) {
                const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
                line.setAttribute("x1", parent.x);
                line.setAttribute("y1", parent.y);
                line.setAttribute("x2", n.x);
                line.setAttribute("y2", n.y);
                line.setAttribute("class", n.is_path ? "link-line optimal-link" : "link-line");
                svg.appendChild(line);
            }
        }
    });

    // Draw circles
    processedNodes.forEach(n => {
        const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        circle.setAttribute("cx", n.x);
        circle.setAttribute("cy", n.y);
        circle.setAttribute("r", n.is_goal ? 8 : (n.is_path ? 5 : 4));

        let color = "#565f69"; // Explored
        if (n.is_goal) color = "#1ed7d3"; // Cyan Success
        else if (n.is_path) color = "#1ed760"; // Green Path

        circle.setAttribute("fill", color);
        circle.setAttribute("class", "node-circle");
        if (n.is_path) circle.setAttribute("filter", "drop-shadow(0 0 5px " + color + ")");

        const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
        title.textContent = `State: ${JSON.stringify(n.state)}\nG: ${n.g}, H: ${n.h}`;
        circle.appendChild(title);

        svg.appendChild(circle);
    });
}

window.updateInsights = async function () {
    const state = getState('curr');
    try {
        const res = await fetch(`${API_BASE}/recommendations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(state)
        });

        if (!res.ok) throw new Error("Insights failed");

        const data = await res.json();

        // Update Recommendations
        recommendationsList.innerHTML = data.recommendations.length > 0
            ? data.recommendations.map(r => `
                <li class="kb-item text-secondary">
                    <span style="color: #ff9800; font-weight: bold; margin-right: 10px;">${r.id}</span> IF ${r.condition} <span style="float: right; color: var(--accent-color);">${r.priority}</span><br>
                    &rarr; ${r.action}
                </li>
            `).join('')
            : '<li class="kb-item text-secondary">Environment optimized.</li>';

        // Update Utility from server response
        if (data.utility !== undefined) {
             updateUtility(data.utility);
        }

    } catch (err) {
        console.error(err);
    }
};

function updateUtility(serverUtility = null) {
    const state = getState('curr');

    // 1. Calculations (Mirroring backend)
    const tempDiff = Math.abs(state.temperature - 24);
    const comfortScore = Math.max(0, 100 - (tempDiff * 10)); 

    let energyCostRaw = 0;
    if (state.ac === "ON") energyCostRaw += 0.5;
    if (state.fan === "LOW") energyCostRaw += 0.1;
    else if (state.fan === "MEDIUM") energyCostRaw += 0.2;
    else if (state.fan === "HIGH") energyCostRaw += 0.3;
    if (state.light === "ON") energyCostRaw += 0.1;

    const energyScore = Math.max(0, 50 - (energyCostRaw * 100)) + 50; 
    const weightedComfortVal = comfortScore * 0.6;
    const energyPenaltyVal = (energyScore) * 0.4;
    const finalUtility = weightedComfortVal + energyPenaltyVal;

    // 2. DOM Updates
    const placeholder = document.getElementById('utility-placeholder');
    const results = document.getElementById('utility-results');
    if (placeholder) placeholder.style.display = 'none';
    if (results) results.style.display = 'block';

    // Use server utility if provided (for accuracy), otherwise use local calc
    const displayUtility = serverUtility !== null ? serverUtility : finalUtility;

    if (utilityValDisplay) utilityValDisplay.textContent = displayUtility.toFixed(1) + "%";
    if (comfortStat) comfortStat.textContent = comfortScore.toFixed(0);
    if (energyStat) energyStat.textContent = energyScore.toFixed(0);
    if (weightedComfort) weightedComfort.textContent = (weightedComfortVal).toFixed(1);
    if (energyPenalty) energyPenalty.textContent = energyPenaltyVal.toFixed(1);
}

function renderAnalytics(data) {
    if (!data || !data.plan) return;

    // 1. Mini Cards
    const totalCost = data.total_cost;
    const nodesExpanded = data.nodes_expanded;
    const nodesGenerated = data.nodes_generated || (nodesExpanded * 4);
    const pathLength = data.plan.length;

    document.getElementById('analytic-total-cost').textContent = totalCost;
    const costStatus = document.getElementById('analytic-cost-status');
    costStatus.textContent = totalCost < 15 ? "Good" : (totalCost < 30 ? "Moderate" : "High");
    costStatus.style.color = totalCost < 15 ? "var(--success-color)" : (totalCost < 30 ? "#ff9800" : "#ff5252");

    const efficiency = nodesExpanded > 0 ? ((pathLength / nodesExpanded) * 100).toFixed(1) : 0;
    document.getElementById('analytic-efficiency').textContent = `${efficiency}%`;

    const avgCost = pathLength > 0 ? (totalCost / pathLength).toFixed(1) : 0;
    document.getElementById('analytic-avg-cost').textContent = avgCost;

    const pruning = nodesGenerated > 0 ? ((1 - (nodesExpanded / nodesGenerated)) * 100).toFixed(1) : 0;
    document.getElementById('analytic-pruning').textContent = `${pruning}%`;

    // 2. Cost Breakdown by Action
    const breakdownList = document.getElementById('cost-breakdown-list');
    const actionCosts = {};
    data.plan.forEach(step => {
        if (!actionCosts[step.action]) {
            actionCosts[step.action] = { cost: 0, icon: step.icon, count: 0 };
        }
        actionCosts[step.action].cost += step.cost;
        actionCosts[step.action].count++;
    });

    breakdownList.innerHTML = Object.entries(actionCosts).map(([name, info]) => {
        const percentage = Math.round((info.cost / (totalCost || 1)) * 100);
        return `
            <div class="breakdown-item">
                <div class="breakdown-icon">${info.icon}</div>
                <div class="breakdown-name">${name}</div>
                <div class="breakdown-bar-container">
                    <div class="breakdown-bar-fill" style="width: ${percentage}%"></div>
                </div>
                <div class="breakdown-value">${info.cost} (${percentage}%)</div>
            </div>
        `;
    }).join('');

    // 3. Temperature Journey (Bar Chart)
    const journeyChart = document.getElementById('temp-journey-chart');
    const temps = [data.initial_state.temperature, ...data.plan.map(s => s.state.temperature)];

    document.getElementById('journey-start-label').textContent = `Start: ${temps[0]}°C`;
    document.getElementById('journey-end-label').textContent = `End: ${temps[temps.length - 1]}°C`;

    const minTemp = 16;
    const maxTemp = 40;
    const range = maxTemp - minTemp;

    journeyChart.innerHTML = temps.map((t, i) => {
        const height = ((t - minTemp) / range) * 100;
        const isLast = i === temps.length - 1;
        return `
            <div class="temp-bar" style="height: ${height}%" title="Step ${i}: ${t}°C">
                ${isLast ? `<span style="position:absolute; top:-20px; font-size:10px; width:100%; text-align:center">${t}°</span>` : ''}
            </div>
        `;
    }).join('');

    // 4. Overall Utility
    const finalState = data.plan.length > 0 ? data.plan[data.plan.length - 1].state : data.initial_state;

    const tempDiff = Math.abs(finalState.temperature - 24);
    const comfortScore = Math.max(0, 1 - (tempDiff / 10.0)) * 20;

    const energyScore = totalCost;
    const utility = (comfortScore / 20) * 0.6 - (energyScore / 20) * 0.4;

    document.getElementById('analytic-utility').textContent = utility.toFixed(2);
    document.getElementById('analytic-comfort-info').textContent = `Comfort: ${Math.round(comfortScore)}/20`;
    document.getElementById('analytic-energy-info').textContent = `Energy: ${energyScore} units`;
}

function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// Global Initialization
updateInsights();
