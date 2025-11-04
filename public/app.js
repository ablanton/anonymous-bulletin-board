// Connect to Socket.io
const socket = io();
const canvas = document.getElementById('boardCanvas');
const ctx = canvas.getContext('2d');
const modal = document.getElementById('messageModal');
const messageInput = document.getElementById('messageInput');
const colorInput = document.getElementById('colorInput');
const postButton = document.getElementById('postButton');
const closeBtn = document.querySelector('.close');

let clickPosition = { x: 0, y: 0 };
let messages = [];
let isDragging = false;
let dragOffset = { x: 0, y: 0 };
let draggedMessage = null;

// Set canvas size
function resizeCanvas() {
    const container = canvas.parentElement;
    canvas.width = container.clientWidth - 40;
    canvas.height = 600;
    redrawMessages();
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Load existing messages
async function loadMessages() {
    try {
        const response = await fetch('/api/messages');
        messages = await response.json();
        redrawMessages();
    } catch (error) {
        console.error('Error loading messages:', error);
    }
}

// Draw all messages on canvas
function redrawMessages() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    messages.forEach(message => {
        drawMessage(message);
    });
}

// Draw a single message
function drawMessage(message) {
    const fontSize = 14;
    const padding = 10;
    const lineHeight = fontSize * 1.4;
    
    ctx.font = `${fontSize}px sans-serif`;
    ctx.fillStyle = message.color || '#000000';
    
    // Calculate text width and height
    const lines = wrapText(ctx, message.content, 250);
    const textHeight = lines.length * lineHeight;
    const maxWidth = Math.max(...lines.map(line => ctx.measureText(line).width));
    
    // Draw background
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(
        message.x - padding,
        message.y - padding,
        maxWidth + padding * 2,
        textHeight + padding * 2
    );
    
    // Draw border
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.lineWidth = 2;
    ctx.strokeRect(
        message.x - padding,
        message.y - padding,
        maxWidth + padding * 2,
        textHeight + padding * 2
    );
    
    // Draw text
    ctx.fillStyle = message.color || '#000000';
    lines.forEach((line, index) => {
        ctx.fillText(
            line,
            message.x,
            message.y + (index * lineHeight)
        );
    });
}

// Wrap text to fit within max width
function wrapText(context, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = words[0];
    
    for (let i = 1; i < words.length; i++) {
        const word = words[i];
        const width = context.measureText(currentLine + ' ' + word).width;
        if (width < maxWidth) {
            currentLine += ' ' + word;
        } else {
            lines.push(currentLine);
            currentLine = word;
        }
    }
    lines.push(currentLine);
    return lines;
}

// Canvas click handler
canvas.addEventListener('click', (e) => {
    if (isDragging) {
        isDragging = false;
        draggedMessage = null;
        return;
    }
    
    const rect = canvas.getBoundingClientRect();
    clickPosition.x = e.clientX - rect.left;
    clickPosition.y = e.clientY - rect.top;
    
    modal.style.display = 'block';
    messageInput.focus();
});

// Close modal
closeBtn.addEventListener('click', () => {
    modal.style.display = 'none';
    messageInput.value = '';
});

window.addEventListener('click', (e) => {
    if (e.target === modal) {
        modal.style.display = 'none';
        messageInput.value = '';
    }
});

// Post message
postButton.addEventListener('click', async () => {
    const content = messageInput.value.trim();
    if (!content) {
        alert('Please enter a message');
        return;
    }
    
    try {
        const response = await fetch('/api/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                content: content,
                x: clickPosition.x,
                y: clickPosition.y,
                color: colorInput.value
            })
        });
        
        if (response.ok) {
            modal.style.display = 'none';
            messageInput.value = '';
            // Message will be added via socket.io event
        } else {
            alert('Failed to post message');
        }
    } catch (error) {
        console.error('Error posting message:', error);
        alert('Error posting message');
    }
});

// Enter key to post
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        postButton.click();
    }
});

// Socket.io event listeners
socket.on('newMessage', (message) => {
    messages.push(message);
    redrawMessages();
});

// Drag functionality
canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Check if clicking on a message
    for (let i = messages.length - 1; i >= 0; i--) {
        const msg = messages[i];
        const fontSize = 14;
        const padding = 10;
        const lines = msg.content.split('\n');
        const textHeight = lines.length * fontSize * 1.4;
        const maxWidth = 250;
        
        if (x >= msg.x - padding && x <= msg.x + maxWidth + padding &&
            y >= msg.y - padding && y <= msg.y + textHeight + padding) {
            isDragging = true;
            draggedMessage = msg;
            dragOffset.x = x - msg.x;
            dragOffset.y = y - msg.y;
            canvas.style.cursor = 'grabbing';
            break;
        }
    }
});

canvas.addEventListener('mousemove', (e) => {
    if (isDragging && draggedMessage) {
        const rect = canvas.getBoundingClientRect();
        draggedMessage.x = e.clientX - rect.left - dragOffset.x;
        draggedMessage.y = e.clientY - rect.top - dragOffset.y;
        redrawMessages();
    }
});

canvas.addEventListener('mouseup', () => {
    if (isDragging) {
        isDragging = false;
        draggedMessage = null;
        canvas.style.cursor = 'crosshair';
    }
});

canvas.addEventListener('mouseleave', () => {
    if (isDragging) {
        isDragging = false;
        draggedMessage = null;
        canvas.style.cursor = 'crosshair';
    }
});

// Initialize
loadMessages();

