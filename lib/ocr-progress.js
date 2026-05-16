const progressMap = new Map();

function setKbProgress(kbId, data) {
    progressMap.set(String(kbId), {
        ...data,
        updatedAt: Date.now()
    });
}

function getKbProgress(kbId) {
    return progressMap.get(String(kbId)) || null;
}

function clearKbProgress(kbId) {
    progressMap.delete(String(kbId));
}

module.exports = { setKbProgress, getKbProgress, clearKbProgress };
