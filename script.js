// ========================================
// STATE MANAGEMENT
// ========================================

let habits = [];

// ========================================
// UTILITY FUNCTIONS
// ========================================

/**
 * Get today's date in YYYY-MM-DD format
 */
const getTodayString = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
};

/**
 * Get yesterday's date in YYYY-MM-DD format
 */
const getYesterdayString = () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.toISOString().split('T')[0];
};

/**
 * Get date string for X days ago
 */
const getDaysAgoString = (daysAgo) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    return date.toISOString().split('T')[0];
};

/**
 * Format date for display
 */
const formatDate = (dateString) => {
    const date = new Date(dateString + 'T00:00:00');
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/**
 * Generate unique ID
 */
const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2);

// ========================================
// HABIT LOGIC
// ========================================

/**
 * Calculate streak for a habit
 * Good habits: streak increases when completed
 * Bad habits: streak increases when NOT completed (abstinence)
 */
const calculateStreak = (habit) => {
    const today = getTodayString();
    const yesterday = getYesterdayString();
    const completedDates = habit.completedDates || [];
    
    // Check if habit was completed today
    const completedToday = completedDates.includes(today);
    
    // Check if habit was completed yesterday
    const completedYesterday = completedDates.includes(yesterday);
    
    if (habit.type === 'good') {
        // For good habits: count consecutive completion days
        if (!completedToday && !completedYesterday) {
            return 0; // Streak broken
        }
        
        let streak = 0;
        let checkDate = new Date();
        
        // If not completed today, start from yesterday
        if (!completedToday) {
            checkDate.setDate(checkDate.getDate() - 1);
        }
        
        // Count backwards until we find a missed day
        while (true) {
            const dateString = checkDate.toISOString().split('T')[0];
            if (completedDates.includes(dateString)) {
                streak++;
                checkDate.setDate(checkDate.getDate() - 1);
            } else {
                break;
            }
        }
        
        return streak;
        
    } else {
        // For bad habits: count consecutive days of abstinence
        // If marked today, streak is broken (they did the bad habit)
        if (completedToday) {
            return 0;
        }
        
        let streak = 1; // Today counts as abstinence
        let checkDate = new Date();
        checkDate.setDate(checkDate.getDate() - 1);
        
        // Count backwards until we find a day they did the bad habit
        while (true) {
            const dateString = checkDate.toISOString().split('T')[0];
            if (!completedDates.includes(dateString)) {
                streak++;
                checkDate.setDate(checkDate.getDate() - 1);
            } else {
                break;
            }
        }
        
        return streak;
    }
};

/**
 * Check if habit should show "Never Miss Twice" warning
 * Returns true if habit was missed yesterday but not today
 */
const shouldShowWarning = (habit) => {
    const today = getTodayString();
    const yesterday = getYesterdayString();
    const completedDates = habit.completedDates || [];
    
    const completedToday = completedDates.includes(today);
    const completedYesterday = completedDates.includes(yesterday);
    
    if (habit.type === 'good') {
        // Show warning if missed yesterday and not completed today yet
        return !completedYesterday && !completedToday;
    } else {
        // For bad habits, show warning if they did it yesterday
        return completedYesterday && !completedToday;
    }
};

/**
 * Check if habit is completed today
 */
const isCompletedToday = (habit) => {
    const today = getTodayString();
    return habit.completedDates.includes(today);
};

/**
 * Toggle habit completion for today
 */
const toggleHabitCompletion = (habitId) => {
    const habit = habits.find(h => h.id === habitId);
    if (!habit) return;
    
    const today = getTodayString();
    const index = habit.completedDates.indexOf(today);
    
    if (index > -1) {
        // Remove completion
        habit.completedDates.splice(index, 1);
    } else {
        // Add completion
        habit.completedDates.push(today);
    }
    
    // Recalculate streak
    habit.streak = calculateStreak(habit);
    
    saveHabits();
    renderHabits();
    updateStats();
};

/**
 * Get completion status for last 7 days
 */
const getWeekHeatmap = (habit) => {
    const heatmap = [];
    for (let i = 6; i >= 0; i--) {
        const dateString = getDaysAgoString(i);
        const completed = habit.completedDates.includes(dateString);
        heatmap.push({
            date: dateString,
            completed: completed,
            label: formatDate(dateString)
        });
    }
    return heatmap;
};

// ========================================
// CRUD OPERATIONS
// ========================================

/**
 * Add a new habit
 */
const addHabit = (title, type, cue) => {
    const newHabit = {
        id: generateId(),
        title: title.trim(),
        type: type,
        streak: 0,
        completedDates: [],
        cue: cue.trim(),
        createdAt: getTodayString()
    };
    
    habits.push(newHabit);
    saveHabits();
    renderHabits();
    updateStats();
};

/**
 * Delete a habit
 */
const deleteHabit = (habitId) => {
    if (!confirm('Are you sure you want to delete this habit?')) return;
    
    habits = habits.filter(h => h.id !== habitId);
    saveHabits();
    renderHabits();
    updateStats();
};

// ========================================
// LOCAL STORAGE
// ========================================

/**
 * Save habits to localStorage
 */
const saveHabits = () => {
    localStorage.setItem('atomic_habits', JSON.stringify(habits));
};

/**
 * Load habits from localStorage
 */
const loadHabits = () => {
    const stored = localStorage.getItem('atomic_habits');
    if (stored) {
        habits = JSON.parse(stored);
        // Recalculate streaks on load
        habits.forEach(habit => {
            habit.streak = calculateStreak(habit);
        });
    }
};

// ========================================
// DOM MANIPULATION
// ========================================

/**
 * Render all habits to the DOM
 */
const renderHabits = () => {
    const habitsGrid = document.getElementById('habitsGrid');
    const emptyState = document.getElementById('emptyState');
    
    // Show empty state if no habits
    if (habits.length === 0) {
        habitsGrid.style.display = 'none';
        emptyState.classList.add('visible');
        return;
    }
    
    habitsGrid.style.display = 'grid';
    emptyState.classList.remove('visible');
    
    // Clear existing habits
    habitsGrid.innerHTML = '';
    
    // Render each habit
    habits.forEach(habit => {
        const card = createHabitCard(habit);
        habitsGrid.appendChild(card);
    });
};

/**
 * Create a habit card element
 */
const createHabitCard = (habit) => {
    const card = document.createElement('div');
    card.className = 'habit-card';
    
    const completedToday = isCompletedToday(habit);
    const showWarning = shouldShowWarning(habit);
    
    if (completedToday) {
        card.classList.add('completed');
    }
    
    if (showWarning) {
        card.classList.add('warning');
    }
    
    // Get heatmap data
    const heatmap = getWeekHeatmap(habit);
    
    // Calculate total completions
    const totalCompletions = habit.completedDates.length;
    
    card.innerHTML = `
        <div class="habit-header">
            <div class="habit-title-section">
                <span class="habit-type-badge ${habit.type}">${habit.type === 'good' ? 'Build' : 'Break'}</span>
                <h3 class="habit-title">${escapeHtml(habit.title)}</h3>
                ${habit.cue ? `<p class="habit-cue">${escapeHtml(habit.cue)}</p>` : ''}
            </div>
            <div class="habit-actions">
                <button class="icon-btn delete-btn" onclick="deleteHabit('${habit.id}')" title="Delete habit">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                </button>
            </div>
        </div>
        
        <div class="habit-stats">
            <div class="habit-stat">
                <span class="habit-stat-value">${habit.streak}</span>
                <span class="habit-stat-label">Streak</span>
            </div>
            <div class="habit-stat">
                <span class="habit-stat-value">${totalCompletions}</span>
                <span class="habit-stat-label">Total</span>
            </div>
        </div>
        
        <div class="habit-heatmap">
            <div class="heatmap-label">Last 7 Days</div>
            <div class="heatmap-grid">
                ${heatmap.map(day => `
                    <div class="heatmap-day ${day.completed ? 'completed' : 'missed'}" title="${day.label}"></div>
                `).join('')}
            </div>
        </div>
        
        <button class="check-button ${habit.type} ${completedToday ? 'checked' : ''}" onclick="toggleHabitCompletion('${habit.id}')">
            <span class="check-icon">
                ${habit.type === 'good' ? `
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="4">
                        <polyline points="20 6 9 17 4 12"/>
                    </svg>
                ` : `
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                `}
            </span>
            <span>
                ${habit.type === 'good' 
                    ? (completedToday ? 'Completed' : 'Mark Complete')
                    : (completedToday ? 'Slipped' : 'Mark Slip')
                }
            </span>
        </button>
    `;
    
    return card;
};

/**
 * Update dashboard statistics
 */
const updateStats = () => {
    const today = getTodayString();
    
    // Active habits count
    const activeHabitsCount = habits.length;
    document.getElementById('activeHabits').textContent = activeHabitsCount;
    
    // Best streak
    const bestStreak = habits.length > 0 
        ? Math.max(...habits.map(h => h.streak))
        : 0;
    document.getElementById('bestStreak').textContent = bestStreak;
    
    // Completed today
    const completedToday = habits.filter(h => {
        if (h.type === 'good') {
            return h.completedDates.includes(today);
        } else {
            // For bad habits, "completed" means they abstained (didn't mark it)
            return !h.completedDates.includes(today);
        }
    }).length;
    document.getElementById('completedToday').textContent = completedToday;
    
    // Completion rate
    const completionRate = activeHabitsCount > 0 
        ? Math.round((completedToday / activeHabitsCount) * 100)
        : 0;
    document.getElementById('completionRate').textContent = completionRate;
    
    // Update circular progress ring
    updateProgressRing(completionRate);
};

/**
 * Update the circular progress ring
 */
const updateProgressRing = (percentage) => {
    const circle = document.querySelector('.progress-ring-circle');
    const radius = 60;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (percentage / 100) * circumference;
    
    circle.style.strokeDashoffset = offset;
};

/**
 * Escape HTML to prevent XSS
 */
const escapeHtml = (text) => {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
};

// ========================================
// EVENT HANDLERS
// ========================================

/**
 * Initialize event listeners
 */
const initEventListeners = () => {
    // Modal controls
    const modalOverlay = document.getElementById('modalOverlay');
    const addHabitBtn = document.getElementById('addHabitBtn');
    const closeModalBtn = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelBtn');
    const habitForm = document.getElementById('habitForm');
    
    // Open modal
    addHabitBtn.addEventListener('click', () => {
        modalOverlay.classList.add('active');
        document.getElementById('habitTitle').focus();
    });
    
    // Close modal
    const closeModal = () => {
        modalOverlay.classList.remove('active');
        habitForm.reset();
    };
    
    closeModalBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    
    // Close on overlay click
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) {
            closeModal();
        }
    });
    
    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modalOverlay.classList.contains('active')) {
            closeModal();
        }
    });
    
    // Form submission
    habitForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const title = document.getElementById('habitTitle').value;
        const type = document.querySelector('input[name="habitType"]:checked').value;
        const cue = document.getElementById('habitCue').value;
        
        if (title.trim()) {
            addHabit(title, type, cue);
            closeModal();
        }
    });
};

// ========================================
// INITIALIZATION
// ========================================

/**
 * Initialize the application
 */
const init = () => {
    loadHabits();
    renderHabits();
    updateStats();
    initEventListeners();
    
    console.log('🎯 Atomic Habit Tracker initialized');
    console.log(`📊 Loaded ${habits.length} habits`);
};

// Start the app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}