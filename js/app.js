const { useState, useEffect, useCallback, useMemo, useRef, useSyncExternalStore } = React;

// Initialize WebsimSocket
const room = new WebsimSocket();

// Main App component
function App() {
    return (
        <div className="container">
            <Header />
            <SodaGenerator />
            <SodaGallery />
        </div>
    );
}

// Header component
function Header() {
    return (
        <div className="header">
            <h1>This Soda Does Not Exist</h1>
            <p>Generate your own imaginary soda flavors with AI. All sodas are visible to everyone in real-time!</p>
        </div>
    );
}

// SodaGenerator component
function SodaGenerator() {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    const handleGenerate = async (e) => {
        e.preventDefault();
        
        if (!name) {
            setErrorMessage("Please enter a name for your soda");
            return;
        }
        
        setIsGenerating(true);
        setErrorMessage('');
        
        try {
            // Generate soda description using LLM
            const sodaDescription = await generateSodaDescription(name);
            
            // Generate soda image using the description
            const imageUrl = await generateSodaImage(name, sodaDescription);
            
            // Save to the database
            await saveSodaToDatabase(name, sodaDescription, imageUrl);
            
            // Reset form
            setName('');
            setDescription('');
        } catch (error) {
            setErrorMessage("Failed to generate soda. Please try again.");
            console.error("Error generating soda:", error);
        } finally {
            setIsGenerating(false);
        }
    };
    
    // Generate soda description using LLM
    const generateSodaDescription = async (sodaName) => {
        try {
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: "You are a creative beverage copywriter. Create enticing, imaginative, and detailed descriptions for fictional soda flavors. Include flavor profile, ingredients, sensory experience, target audience, and a brief fictional company backstory. Be vivid, playful and original. Keep descriptions between 150-200 words."
                    },
                    {
                        role: "user",
                        content: `Create a detailed and imaginative description for a fictional soda called "${sodaName}".`
                    }
                ]
            });
            
            return completion.content;
        } catch (error) {
            console.error("Error generating soda description:", error);
            throw error;
        }
    };
    
    // Generate soda image using LLM and the description
    const generateSodaImage = async (sodaName, sodaDescription) => {
        try {
            // First, create a prompt for the image generation
            const imagePromptCompletion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: "You create detailed image generation prompts for fictional soda cans/bottles. Based on the soda name and description, create a prompt that will result in a photorealistic, attractive beverage product visualization. Include details about the container design, colors, label elements, and environment/setting. Do not include any text in your response other than the image generation prompt."
                    },
                    {
                        role: "user",
                        content: `Create an image generation prompt for a soda named "${sodaName}" with this description: "${sodaDescription}"`
                    }
                ]
            });
            
            const imagePrompt = imagePromptCompletion.content;
            
            // Now generate the actual image
            const result = await websim.imageGen({
                prompt: `${imagePrompt}. Photorealistic product photography of a soda can or bottle, studio lighting, high resolution, crisp details, professional product shot`,
                aspect_ratio: "3:4"
            });
            
            return result.url;
        } catch (error) {
            console.error("Error generating soda image:", error);
            throw error;
        }
    };
    
    // Save soda data to the database
    const saveSodaToDatabase = async (sodaName, sodaDescription, imageUrl) => {
        try {
            await room.collection('soda').create({
                name: sodaName,
                description: sodaDescription,
                imageUrl: imageUrl
            });
        } catch (error) {
            console.error("Error saving soda to database:", error);
            throw error;
        }
    };

    return (
        <div className="generator-form">
            <h2>Generate a New Soda</h2>
            {errorMessage && <div className="error-message">{errorMessage}</div>}
            <form onSubmit={handleGenerate}>
                <div className="form-group">
                    <label htmlFor="sodaName">Soda Name:</label>
                    <input 
                        type="text" 
                        id="sodaName" 
                        value={name} 
                        onChange={(e) => setName(e.target.value)} 
                        placeholder="Enter a creative soda name"
                        disabled={isGenerating}
                    />
                </div>
                <button type="submit" disabled={isGenerating}>
                    {isGenerating ? 'Generating...' : 'Generate Soda'}
                </button>
            </form>
            
            {isGenerating && (
                <div className="loading-container">
                    <div className="loading-spinner"></div>
                    <div className="loading-text">Creating your soda with AI...</div>
                </div>
            )}
        </div>
    );
}

// SodaGallery component
function SodaGallery() {
    const sodas = useSyncExternalStore(
        room.collection('soda').subscribe,
        () => room.collection('soda').getList()
    );

    return (
        <div>
            <h2>Soda Gallery</h2>
            {sodas.length === 0 ? (
                <div className="loading-container">
                    <p>No sodas have been created yet. Be the first to create one!</p>
                </div>
            ) : (
                <div className="gallery">
                    {sodas.map(soda => (
                        <SodaCard key={soda.id} soda={soda} />
                    ))}
                </div>
            )}
        </div>
    );
}

// SodaCard component
function SodaCard({ soda }) {
    return (
        <div className="soda-card">
            <img 
                src={soda.imageUrl} 
                alt={soda.name} 
                className="soda-image" 
                loading="lazy"
            />
            <div className="soda-content">
                <h3 className="soda-title">{soda.name}</h3>
                <p className="soda-creator">Created by {soda.username}</p>
                <p className="soda-description">{soda.description}</p>
            </div>
        </div>
    );
}

// Render the App
ReactDOM.render(<App />, document.getElementById('root'));

