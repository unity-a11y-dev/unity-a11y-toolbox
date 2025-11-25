const express = require('express');
const path = require('path');
const app = express();

// Set the port from environment variable or default to 3000
const PORT = process.env.PORT || 3000;

// Serve static files (CSS, images, etc.)
app.use(express.static(__dirname));

// Route for the main install page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'install.html'));
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'OK', message: 'A11y Toolbox is running' });
});

// Start the server
app.listen(PORT, () => {
    console.log(`A11y Toolbox server is running on port ${PORT}`);
});