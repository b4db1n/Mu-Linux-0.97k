#pragma once

#include <cstdint>

// Pure MU Helper rules shared by Helper.cpp and the standalone unit tests:
// blocking gates, cooldown intervals and HP/MP thresholds. Header-only so the
// tests do not need the client globals or the full client build.
namespace HelperRules
{
// Blocker snapshot gathered from the client globals each tick.
struct GateState
{
    int sceneFlag = 0;
    bool heroPresent = false;
    bool heroDead = false;
    bool loadingWorld = false;
    bool errorMessage = false;
    bool textFocus = false;      // chat/text input or window text focus
    bool panelOpen = false;      // inventory, trade, shop, warehouse, event windows
    bool questPanelOpen = false;
    bool goldenArcherPanelOpen = false;
    bool moveListOpen = false;
    bool eventTimerOpen = false;
};

inline bool IsBlocked(const GateState& state)
{
    return state.sceneFlag != 5 ||
           !state.heroPresent ||
           state.heroDead ||
           state.loadingWorld ||
           state.errorMessage ||
           state.textFocus ||
           state.panelOpen ||
           state.questPanelOpen ||
           state.goldenArcherPanelOpen ||
           state.moveListOpen ||
           state.eventTimerOpen;
}

// Cooldown check with DWORD-style wrap-around subtraction.
inline bool IntervalElapsed(std::uint32_t now, std::uint32_t last, std::uint32_t intervalMs)
{
    return static_cast<std::uint32_t>(now - last) >= intervalMs;
}

// True when current is strictly below percent of max; an empty pool is ignored.
inline bool BelowPercent(std::uint64_t current, std::uint64_t max, int percent)
{
    return max > 0 && current * 100 < max * static_cast<std::uint64_t>(percent);
}
} // namespace HelperRules
