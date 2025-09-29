class RateChecker {
    constructor() {
        this.apiUrl = '../backend/api/rates.php';
        this.initializeEventListeners();
        this.initializeDatePickers();
        this.updateAgeInputs();
    }

    initializeEventListeners() {
        const form = document.getElementById('rateForm');
        const occupantsInput = document.getElementById('occupants');

        form.addEventListener('submit', (e) => this.handleSubmit(e));
        occupantsInput.addEventListener('change', () => this.updateAgeInputs());
    }

    initializeDatePickers() {
        flatpickr('#arrival', {
            dateFormat: 'd/m/Y',
            minDate: 'today',
            onChange: (selectedDates, dateStr) => {
                if (selectedDates[0]) {
                    const departurePicker = document.getElementById('departure')._flatpickr;
                    departurePicker.set('minDate', selectedDates[0]);
                }
            }
        });

        flatpickr('#departure', {
            dateFormat: 'd/m/Y',
            minDate: 'today'
        });
    }

    updateAgeInputs() {
        const occupants = parseInt(document.getElementById('occupants').value) || 1;
        const container = document.getElementById('agesContainer');
        
        container.innerHTML = '';
        
        for (let i = 0; i < occupants; i++) {
            const input = document.createElement('input');
            input.type = 'number';
            input.name = 'ages[]';
            input.min = '0';
            input.max = '120';
            input.placeholder = `Person ${i + 1} Age`;
            input.required = true;
            container.appendChild(input);
        }
    }

    async handleSubmit(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const payload = this.preparePayload(formData);
        
        if (!this.validatePayload(payload)) {
            return;
        }

        await this.submitPayload(payload);
    }

    preparePayload(formData) {
        const ages = formData.getAll('ages[]').map(age => parseInt(age));
        
        return {
            'Unit Name': formData.get('unitName'),
            'Arrival': formData.get('arrival'),
            'Departure': formData.get('departure'),
            'Occupants': parseInt(formData.get('occupants')),
            'Ages': ages
        };
    }

    validatePayload(payload) {
        this.hideError();
        
        // Check if all ages are provided
        if (payload.Ages.length !== payload.Occupants) {
            this.showError('Please provide ages for all occupants');
            return false;
        }

        // Validate ages
        for (let age of payload.Ages) {
            if (age < 0 || age > 120) {
                this.showError('Please enter valid ages (0-120)');
                return false;
            }
        }

        // Validate dates
        const arrivalDate = this.parseDate(payload.Arrival);
        const departureDate = this.parseDate(payload.Departure);
        
        if (arrivalDate >= departureDate) {
            this.showError('Departure date must be after arrival date');
            return false;
        }

        return true;
    }

    parseDate(dateString) {
        const [day, month, year] = dateString.split('/');
        return new Date(year, month - 1, day);
    }

    async submitPayload(payload) {
        this.showLoading();
        this.hideResults();
        this.hideError();

        try {
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Unknown error occurred');
            }

            this.displayResults(data, payload);
            
        } catch (error) {
            this.showError(error.message);
        } finally {
            this.hideLoading();
        }
    }

    displayResults(apiResponse, originalPayload) {
        const resultsDiv = document.getElementById('resultsContent');
        
        // Check if we have a valid rate response
        const hasRate = apiResponse && typeof apiResponse.Rate !== 'undefined';
        const isAvailable = hasRate && apiResponse.Rate > 0;
        
        resultsDiv.innerHTML = `
            <div class="rate-card">
                <div class="rate-info">
                    <div class="info-item">
                        <span class="info-label">Unit Name</span>
                        <span class="info-value">${originalPayload['Unit Name']}</span>
                    </div>
                    <div class="info-item">
                        <span class="info-label">Date Range</span>
                        <span class="info-value">${originalPayload.Arrival} - ${originalPayload.Departure}</span>
                    </div>
                    <div class="info-item">
                        <span class="info-label">Rate</span>
                        <span class="info-value">${hasRate ? `${apiResponse.Currency || 'NAD'} ${apiResponse.Rate}` : 'Not Available'}</span>
                    </div>
                    <div class="info-item">
                        <span class="info-label">Status</span>
                        <span class="availability ${isAvailable ? 'available' : 'unavailable'}">
                            ${isAvailable ? 'Available' : 'Not Available'}
                        </span>
                    </div>
                </div>
                ${hasRate && apiResponse.RateDetails ? `
                    <div class="rate-details">
                        <h4>Rate Breakdown:</h4>
                        ${apiResponse.RateDetails.map(detail => `
                            <div class="detail-item">
                                ${detail.Date}: ${apiResponse.Currency || 'NAD'} ${detail.Rate}
                            </div>
                        `).join('')}
                        <div class="detail-total">
                            <strong>Total: ${apiResponse.Currency || 'NAD'} ${apiResponse.Total || apiResponse.Rate}</strong>
                        </div>
                    </div>
                ` : ''}
            </div>
        `;
        
        this.showResults();
    }

    showLoading() {
        document.getElementById('loading').classList.remove('hidden');
        document.getElementById('submitBtn').disabled = true;
    }

    hideLoading() {
        document.getElementById('loading').classList.add('hidden');
        document.getElementById('submitBtn').disabled = false;
    }

    showResults() {
        document.getElementById('results').classList.remove('hidden');
    }

    hideResults() {
        document.getElementById('results').classList.add('hidden');
    }

    showError(message) {
        const errorDiv = document.getElementById('error');
        errorDiv.textContent = message;
        errorDiv.classList.remove('hidden');
    }

    hideError() {
        document.getElementById('error').classList.add('hidden');
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new RateChecker();
});