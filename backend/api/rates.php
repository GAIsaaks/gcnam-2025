<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Only allow POST method
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit();
}

// Get JSON input
$input = json_decode(file_get_contents('php://input'), true);

// Validate input
if (!$input) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid JSON input']);
    exit();
}

// Required fields validation
$requiredFields = ['Unit Name', 'Arrival', 'Departure', 'Occupants', 'Ages'];
foreach ($requiredFields as $field) {
    if (!isset($input[$field])) {
        http_response_code(400);
        echo json_encode(['error' => "Missing required field: $field"]);
        exit();
    }
}

try {
    // Transform the payload
    $transformedPayload = transformPayload($input);
    
    // Send to remote API
    $response = sendToRemoteAPI($transformedPayload);
    
    // Return the response
    echo $response;
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage()]);
}

/**
 * Transform input payload to remote API format
 */
function transformPayload($input) {
    // Date format conversion: dd/mm/yyyy to yyyy-mm-dd
    $arrivalDate = DateTime::createFromFormat('d/m/Y', $input['Arrival']);
    $departureDate = DateTime::createFromFormat('d/m/Y', $input['Departure']);
    
    if (!$arrivalDate || !$departureDate) {
        throw new Exception('Invalid date format. Use dd/mm/yyyy');
    }
    
    // Map Unit Name to Unit Type ID
    $unitTypeId = mapUnitNameToId($input['Unit Name']);
    
    // Calculate adults and children
    // Assumption: Adults are 18 years and older
    $adults = 0;
    $children = 0;
    
    foreach ($input['Ages'] as $age) {
        if ($age >= 18) {
            $adults++;
        } else {
            $children++;
        }
    }
    
    // Validate occupants count matches ages count
    if (count($input['Ages']) !== $input['Occupants']) {
        throw new Exception('Occupants count does not match number of ages provided');
    }
    
    // Build guests array
    $guests = [];
    for ($i = 0; $i < $adults; $i++) {
        $guests[] = ['Age Group' => 'Adult'];
    }
    for ($i = 0; $i < $children; $i++) {
        $guests[] = ['Age Group' => 'Child'];
    }
    
    return [
        'Unit Type ID' => $unitTypeId,
        'Arrival' => $arrivalDate->format('Y-m-d'),
        'Departure' => $departureDate->format('Y-m-d'),
        'Guests' => $guests
    ];
}

/**
 * Map Unit Name to Unit Type ID
 * In a real application, this would come from a database
 */
function mapUnitNameToId($unitName) {
    $unitMappings = [
        'Standard Room' => -2147483637,
        'Deluxe Suite' => -2147483456,
        'Luxury Villa' => -2147483637,
        'Family Room' => -2147483456
    ];
    
    return $unitMappings[$unitName] ?? -2147483637; // Default to first test ID
}

/**
 * Send transformed payload to remote API
 */
function sendToRemoteAPI($payload) {
    $remoteApiUrl = 'https://dev.gondwana-collection.com/Web-Store/Rates/Rates.php';
    
    $ch = curl_init();
    curl_setopt_array($ch, [
        CURLOPT_URL => $remoteApiUrl,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json',
            'Accept: application/json'
        ],
        CURLOPT_TIMEOUT => 30,
        CURLOPT_SSL_VERIFYPEER => false // Only for testing, remove in production
    ]);
    
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);
    curl_close($ch);
    
    if ($error) {
        throw new Exception('Remote API error: ' . $error);
    }
    
    if ($httpCode !== 200) {
        throw new Exception('Remote API returned HTTP ' . $httpCode);
    }
    
    return $response;
}
?>