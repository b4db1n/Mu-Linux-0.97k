#include "game/helper/HelperRules.h"

#include <gtest/gtest.h>

namespace {

HelperRules::GateState InGame()
{
    HelperRules::GateState state;
    state.sceneFlag = 5;
    state.heroPresent = true;
    return state;
}

} // namespace

TEST(HelperRules, InGameWithLiveHeroIsNotBlocked)
{
    EXPECT_FALSE(HelperRules::IsBlocked(InGame()));
}

TEST(HelperRules, DefaultStateIsBlocked)
{
    EXPECT_TRUE(HelperRules::IsBlocked(HelperRules::GateState{}));
}

TEST(HelperRules, BlockedOutsideGameScene)
{
    for (int scene : {0, 4, 6, -1})
    {
        HelperRules::GateState state = InGame();
        state.sceneFlag = scene;
        EXPECT_TRUE(HelperRules::IsBlocked(state)) << "scene " << scene;
    }
}

TEST(HelperRules, BlockedWithoutHero)
{
    HelperRules::GateState state = InGame();
    state.heroPresent = false;
    EXPECT_TRUE(HelperRules::IsBlocked(state));
}

TEST(HelperRules, EachBlockerAloneBlocks)
{
    {
        HelperRules::GateState state = InGame();
        state.heroDead = true;
        EXPECT_TRUE(HelperRules::IsBlocked(state));
    }
    {
        HelperRules::GateState state = InGame();
        state.loadingWorld = true;
        EXPECT_TRUE(HelperRules::IsBlocked(state));
    }
    {
        HelperRules::GateState state = InGame();
        state.errorMessage = true;
        EXPECT_TRUE(HelperRules::IsBlocked(state));
    }
    {
        HelperRules::GateState state = InGame();
        state.textFocus = true;
        EXPECT_TRUE(HelperRules::IsBlocked(state));
    }
    {
        HelperRules::GateState state = InGame();
        state.panelOpen = true;
        EXPECT_TRUE(HelperRules::IsBlocked(state));
    }
    {
        HelperRules::GateState state = InGame();
        state.questPanelOpen = true;
        EXPECT_TRUE(HelperRules::IsBlocked(state));
    }
    {
        HelperRules::GateState state = InGame();
        state.goldenArcherPanelOpen = true;
        EXPECT_TRUE(HelperRules::IsBlocked(state));
    }
    {
        HelperRules::GateState state = InGame();
        state.moveListOpen = true;
        EXPECT_TRUE(HelperRules::IsBlocked(state));
    }
    {
        HelperRules::GateState state = InGame();
        state.eventTimerOpen = true;
        EXPECT_TRUE(HelperRules::IsBlocked(state));
    }
}

TEST(HelperRules, PotionIntervalBoundaryIsInclusive)
{
    EXPECT_FALSE(HelperRules::IntervalElapsed(299, 0, 300));
    EXPECT_TRUE(HelperRules::IntervalElapsed(300, 0, 300));
    EXPECT_TRUE(HelperRules::IntervalElapsed(301, 0, 300));
    EXPECT_FALSE(HelperRules::IntervalElapsed(0, 0, 300));
}

TEST(HelperRules, PickupIntervalBoundaryIsInclusive)
{
    EXPECT_FALSE(HelperRules::IntervalElapsed(699, 100, 700));
    EXPECT_TRUE(HelperRules::IntervalElapsed(800, 100, 700));
}

TEST(HelperRules, ZeroIntervalAlwaysElapsed)
{
    EXPECT_TRUE(HelperRules::IntervalElapsed(42, 42, 0));
}

TEST(HelperRules, IntervalElapsedHandlesCounterWrapAround)
{
    const std::uint32_t last = 0xFFFFFF00u;
    EXPECT_FALSE(HelperRules::IntervalElapsed(0x0000002Bu, last, 300));
    EXPECT_TRUE(HelperRules::IntervalElapsed(0x0000002Cu, last, 300));
}

TEST(HelperRules, BelowPercentIsStrictlyBelow)
{
    EXPECT_TRUE(HelperRules::BelowPercent(59, 100, 60));
    EXPECT_FALSE(HelperRules::BelowPercent(60, 100, 60));
    EXPECT_FALSE(HelperRules::BelowPercent(61, 100, 60));
}

TEST(HelperRules, BelowPercentForManaThreshold)
{
    EXPECT_TRUE(HelperRules::BelowPercent(49, 100, 50));
    EXPECT_FALSE(HelperRules::BelowPercent(50, 100, 50));
}

TEST(HelperRules, BelowPercentIgnoresEmptyPool)
{
    EXPECT_FALSE(HelperRules::BelowPercent(0, 0, 60));
    EXPECT_FALSE(HelperRules::BelowPercent(10, 0, 60));
}

TEST(HelperRules, BelowPercentEdges)
{
    EXPECT_TRUE(HelperRules::BelowPercent(0, 100, 60));
    EXPECT_TRUE(HelperRules::BelowPercent(99, 100, 100));
    EXPECT_FALSE(HelperRules::BelowPercent(100, 100, 100));
    EXPECT_FALSE(HelperRules::BelowPercent(10, 100, 0));
}

TEST(HelperRules, BelowPercentUsesWideArithmetic)
{
    const std::uint64_t maxValue = 1000000000ULL * 100ULL;
    EXPECT_TRUE(HelperRules::BelowPercent(maxValue * 59ULL / 100ULL, maxValue, 60));
    EXPECT_FALSE(HelperRules::BelowPercent(maxValue * 60ULL / 100ULL, maxValue, 60));
}
