// Helper.cpp — MU Helper ligero del cliente (servidor sin cambios).
//
// Auto-ataque: se suma al camino del mando/táctil (Pad_Apply + PadControls_Target),
//   que elige el monstruo vivo Kind==2 más cercano con línea de tiro y deja que
//   Combat/Attack apliquen zona segura, animación y cadencia.
// Auto-poción: HUD_UseQuickItem (el mismo 0x26 de Q/W/E), vida primero y maná
//   después, con throttle >= 300 ms (el server tolera 50 ms).
// Auto-recogida: HUD_PickUpNearestItem cada ~700 ms, solo dentro de la caja ±2
//   tiles que acepta CMap::CheckItemGive, respetando el latch SendGetItem.

#include "stdafx.h"
#include "game/helper/Helper.h"
#include "game/helper/HelperRules.h"
#include "app/config/UserSettings.h"
#include "game/core/HeroVitals.h"
#include "platform/ITimer.h"
#include "platform/Text.h"
#include "ui/AccountWindow.h"
#include "ui/DialogMessage.h"
#include "ui/EventTimer.h"
#include "ui/MoveList.h"
#include "ui/SkinWindow.h"
#include "globals.h"
#include "functions.h"
#include <cstdint>

namespace {
constexpr DWORD kPotionIntervalMs = 300;   // >= 300 ms entre pociones
constexpr DWORD kPickupIntervalMs = 700;   // ~700 ms entre recogidas

bool  s_active = false;                    // master por F9; arranca apagado
bool  s_attackHeld = false;                // lo lee Pad_Apply este tick
DWORD s_lastPotionTick = 0;
DWORD s_lastPickupTick = 0;

bool Helper_Blocked()
{
    HelperRules::GateState state;
    state.sceneFlag = (int)SceneFlag;
    state.heroPresent = Hero != nullptr;
    state.heroDead = state.sceneFlag == 5 && Hero != nullptr && AsCharacter(Hero)->Dead != 0;
    state.loadingWorld = LoadingWorld != 0;             // teleport/carga en curso
    state.errorMessage = ErrorMessage != MESSAGE_NONE;  // carteles/menú/opciones
    // Chat y campos de texto.
    state.textFocus = InputEnable != 0 || TabInputEnable != 0 || GuildInputEnable != 0 ||
        SkinWindow::HasTextFocus() || AccountWindow::HasTextFocus();
    // Paneles, trade, baúl, tiendas, ventanas de evento.
    state.panelOpen = InventoryOpened || CharacterOpened || ShopOpened || WarehouseOpened ||
        ChaosMixOpened || TradeOpened || EventWindowOpened || GuildCreatorOpened ||
        PartyOpened || GuildOpened || ServerDivisionOpened || _g_bEventChipDialogEnable;
    state.questPanelOpen = (g_csQuest != 0) &&
        (*(char*)((uintptr_t)g_csQuest + 0x1c87f) != 0);
    state.goldenArcherPanelOpen = GoldenArcherOpenType != 0 && GoldenArcherOpenType != 3;
    state.moveListOpen = gMoveList.IsOpen();
    state.eventTimerOpen = gEventTimer.IsOpen();
    return HelperRules::IsBlocked(state);
}
}

void Helper_Tick()
{
    s_attackHeld = false;
    if (Helper_Blocked()) return;

    const DWORD now = Platform::GetTimer().Ticks();

    // F9 master toggle; benchmark uses F8 so both work in Debug/MU_BENCHMARK.
    if (PressKey(VK_F9)) {
        s_active = !s_active;
        char msg[128];
        if (s_active) {
            const bool attack = gUserSettings.GetHelperAutoAttack();
            const bool potion = gUserSettings.GetHelperAutoPotion();
            const bool pickup = gUserSettings.GetHelperAutoPickup();
            if (!attack && !potion && !pickup)
                Platform::TextFormatSecure(msg, sizeof(msg), "Helper: ON (enable [Helper] actions in Config.ini)");
            else
                Platform::TextFormatSecure(msg, sizeof(msg), "Helper: ON (attack %d, potion %d, pickup %d)",
                    attack ? 1 : 0, potion ? 1 : 0, pickup ? 1 : 0);
        } else {
            Platform::TextCopySecure(msg, sizeof(msg), "Helper: OFF");
        }
        UIChatLogWindow_AddText("HELPER", msg, 1);
    }
    if (!s_active) return;

    // Auto-ataque: Pad_Apply consulta Helper_AttackHeld() y lo combina con el
    // mando.  Pad_TargetValid solo acepta Object.Live && Kind==2 && !Dead &&
    // Visible; nunca jugadores ni NPC.  La zona segura y las animaciones se
    // validan en el flujo normal de Attack/Combat y en el server.
    if (gUserSettings.GetHelperAutoAttack()) s_attackHeld = true;

    // Auto-poción: vida primero; si no hubo poción de vida, prueba maná.
    if (gUserSettings.GetHelperAutoPotion() &&
        HelperRules::IntervalElapsed(now, s_lastPotionTick, kPotionIntervalMs)) {
        const uint64_t hp = gHeroVitals.GetCurrent(VITAL_LIFE);
        const uint64_t maxHp = gHeroVitals.GetMax(VITAL_LIFE);
        const uint64_t mp = gHeroVitals.GetCurrent(VITAL_MANA);
        const uint64_t maxMp = gHeroVitals.GetMax(VITAL_MANA);
        const bool lowHp = HelperRules::BelowPercent(hp, maxHp, gUserSettings.GetHelperHpPercent());
        const bool lowMp = HelperRules::BelowPercent(mp, maxMp, gUserSettings.GetHelperMpPercent());
        bool used = false;
        if (lowHp) used = HUD_UseQuickItem(0);   // slot 0 = vida (Q)
        if (!used && lowMp) used = HUD_UseQuickItem(1); // slot 1 = maná (W)
        if (used) s_lastPotionTick = now;
    }

    // Auto-recogida: solo ítems visibles dentro de ±2 tiles del héroe, que es
    // lo que valida CMap::CheckItemGive en el server.  HUD_PickUpNearestItem
    // respeta SendGetItem, el ítem en el cursor y el inventario lleno.
    if (gUserSettings.GetHelperAutoPickup() &&
        HelperRules::IntervalElapsed(now, s_lastPickupTick, kPickupIntervalMs)) {
        HUD_PickUpNearestItem(true);
        s_lastPickupTick = now;
    }
}

bool Helper_AttackHeld() { return s_attackHeld; }

int Helper_ActiveTarget()
{
    if (!s_active || !s_attackHeld) return -1;
    return PadControls_CurrentTarget();
}
