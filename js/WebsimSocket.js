class WebsimSocket {
    constructor() {
        this.socket = new WebSocket('wss://websim.ai/socket');
        this.party = {
            client: {},
            peers: {},
            subscribe: (callback) => {
                this.peerSubscribers.push(callback);
                return () => {
                    this.peerSubscribers = this.peerSubscribers.filter(sub => sub !== callback);
                };
            }
        };
        this.peerSubscribers = [];
        this.collections = {};
        this.onmessage = null;
        
        this.socket.onopen = () => {
            console.log('Connected to WebsimSocket');
        };
        
        this.socket.onmessage = (event) => {
            const message = JSON.parse(event.data);
            
            if (message.type === 'connected') {
                this.party.client = {
                    id: message.clientId,
                    username: message.username
                };
                this.party.peers[message.clientId] = {
                    id: message.clientId,
                    username: message.username
                };
                this.notifyPeerSubscribers();
            } else if (message.type === 'disconnected') {
                delete this.party.peers[message.clientId];
                this.notifyPeerSubscribers();
            } else if (message.type === 'peer_update') {
                this.party.peers = message.peers;
                this.notifyPeerSubscribers();
            }
            
            if (this.onmessage) {
                this.onmessage(message);
            }
        };
    }
    
    send(data) {
        if (this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify(data));
        } else {
            console.error('Socket not connected');
        }
    }
    
    notifyPeerSubscribers() {
        for (const callback of this.peerSubscribers) {
            callback(this.party.peers);
        }
    }
    
    collection(type) {
        if (!this.collections[type]) {
            this.collections[type] = new Collection(this, type);
        }
        return this.collections[type];
    }
}

class Collection {
    constructor(websimSocket, type) {
        this.websimSocket = websimSocket;
        this.type = type;
        this.records = [];
        this.subscribers = [];
        this.filters = {};
        this.fetchInitialRecords();
    }
    
    async fetchInitialRecords() {
        try {
            const response = await fetch(`https://websim.ai/api/collection/${this.type}`);
            if (response.ok) {
                this.records = await response.json();
                this.notifySubscribers();
            }
        } catch (error) {
            console.error('Error fetching records:', error);
        }
    }
    
    filter(filterCriteria) {
        const filteredCollection = new Collection(this.websimSocket, this.type);
        filteredCollection.filters = filterCriteria;
        return filteredCollection;
    }
    
    getList() {
        if (Object.keys(this.filters).length === 0) {
            return this.records;
        }
        
        return this.records.filter(record => {
            for (const key in this.filters) {
                if (record[key] !== this.filters[key]) {
                    return false;
                }
            }
            return true;
        });
    }
    
    async create(data) {
        try {
            const payload = {
                type: this.type,
                ...data
            };
            
            const response = await fetch('https://websim.ai/api/record', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
            
            if (response.ok) {
                const newRecord = await response.json();
                this.records.unshift(newRecord);
                this.notifySubscribers();
                return newRecord;
            }
        } catch (error) {
            console.error('Error creating record:', error);
            throw error;
        }
    }
    
    async update(id, data) {
        try {
            const response = await fetch(`https://websim.ai/api/record/${id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });
            
            if (response.ok) {
                const updatedRecord = await response.json();
                this.records = this.records.map(record => 
                    record.id === id ? updatedRecord : record
                );
                this.notifySubscribers();
                return updatedRecord;
            }
        } catch (error) {
            console.error('Error updating record:', error);
            throw error;
        }
    }
    
    async delete(id) {
        try {
            const response = await fetch(`https://websim.ai/api/record/${id}`, {
                method: 'DELETE'
            });
            
            if (response.ok) {
                this.records = this.records.filter(record => record.id !== id);
                this.notifySubscribers();
                return true;
            }
        } catch (error) {
            console.error('Error deleting record:', error);
            throw error;
        }
    }
    
    subscribe(callback) {
        this.subscribers.push(callback);
        callback(this.getList());
        return () => {
            this.subscribers = this.subscribers.filter(sub => sub !== callback);
        };
    }
    
    notifySubscribers() {
        for (const callback of this.subscribers) {
            callback(this.getList());
        }
    }
}

// Add WebsimSocket to the window object
window.WebsimSocket = WebsimSocket;

