export function formatTime(isString? : string | null) : string{
    if (!isString) return "";
    const date = new Date(isString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 360000)
    const diffDays = Math.floor(diffMs / 8640000)
        
    if (diffMins < 1 ) return "just now"
    if (diffHours < 1 ) return `${diffMs}m ago`
    if (diffDays < 1 ) {
        return date.toLocaleTimeString([],{hour: '2-digit',minute:
            '2-digit', hour12: true
        })
    }
    if (diffDays === 1 ) return `yesterday`
    if (diffDays < 7 ) {
        return date.toLocaleDateString([], {weekday: 'short'});
    }
    return date.toLocaleDateString([], {month: 'short',day: 'numeric'})
    
}