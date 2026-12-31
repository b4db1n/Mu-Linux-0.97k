#include "ResetTableMath.h"

#include <gtest/gtest.h>

#include <array>

namespace {

using Levels = std::array<int, RESET_TABLE_ACCOUNT_LEVELS>;

RESET_TABLE_INFO Row(int minReset, int maxReset, const Levels& level,
                     const Levels& money, const Levels& point)
{
    RESET_TABLE_INFO info{};
    info.MinReset = minReset;
    info.MaxReset = maxReset;
    for (int i = 0; i < RESET_TABLE_ACCOUNT_LEVELS; ++i)
    {
        info.Level[i] = level[i];
        info.Money[i] = money[i];
        info.Point[i] = point[i];
    }
    return info;
}

} // namespace

TEST(ResetTableMath, AccountLevelWidthMatchesServer)
{
    EXPECT_EQ(RESET_TABLE_ACCOUNT_LEVELS, 4);
}

TEST(ResetTableMath, LevelUsesNextResetAndFallsBackOutsideTable)
{
    const Levels values{350, 300, 320, 400};
    const std::vector<RESET_TABLE_INFO> table = {
        Row(1, 3, values, values, values),
    };

    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 0, 0, 999), 350);
    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 2, 0, 999), 350);
    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 3, 0, 999), 999);
}

TEST(ResetTableMath, LevelUsesAccountColumnAndFallsBackOnMinusOne)
{
    const Levels level{-1, 300, -1, 400};
    const std::vector<RESET_TABLE_INFO> table = {
        Row(1, 5, level, level, level),
    };

    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 0, 0, 777), 777);
    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 0, 1, 777), 300);
    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 0, 2, 777), 777);
    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 0, 3, 777), 400);
}

TEST(ResetTableMath, FirstMatchingRowWinsForLevel)
{
    const Levels first{100, 100, 100, 100};
    const Levels second{200, 200, 200, 200};
    const std::vector<RESET_TABLE_INFO> table = {
        Row(1, 2, first, first, first),
        Row(2, 5, second, second, second),
    };

    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 0, 0, 999), 100);
    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 1, 0, 999), 100);
    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 2, 0, 999), 200);
    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 5, 0, 999), 999);
}

TEST(ResetTableMath, MoneyUsesNextResetAndAccountColumn)
{
    const Levels level{0, 0, 0, 0};
    const Levels money{5000000, 4000000, -1, 6000000};
    const Levels point{0, 0, 0, 0};
    const std::vector<RESET_TABLE_INFO> table = {
        Row(1, 4, level, money, point),
    };

    EXPECT_EQ(ResetTableMath::ResolveMoney(table, 0, 0, 1), 5000000);
    EXPECT_EQ(ResetTableMath::ResolveMoney(table, 3, 0, 1), 5000000);
    EXPECT_EQ(ResetTableMath::ResolveMoney(table, 0, 1, 1), 4000000);
    EXPECT_EQ(ResetTableMath::ResolveMoney(table, 0, 2, 1), 1);
    EXPECT_EQ(ResetTableMath::ResolveMoney(table, 0, 3, 1), 6000000);
    EXPECT_EQ(ResetTableMath::ResolveMoney(table, 4, 0, 1), 1);
}

TEST(ResetTableMath, EmptyTableUsesFallback)
{
    const std::vector<RESET_TABLE_INFO> table;

    EXPECT_EQ(ResetTableMath::ResolveLevel(table, 5, 0, 111), 111);
    EXPECT_EQ(ResetTableMath::ResolveMoney(table, 5, 0, 222), 222);
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 3, 0, 10), 30);
}

TEST(ResetTableMath, PointsSumEveryResetInRange)
{
    const Levels level{0, 0, 0, 0};
    const Levels money{0, 0, 0, 0};
    const Levels first{50, 50, 50, 50};
    const Levels second{25, 25, 25, 25};
    const std::vector<RESET_TABLE_INFO> table = {
        Row(1, 2, level, money, first),
        Row(3, 5, level, money, second),
    };

    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 0, 0, 10), 0);
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 1, 0, 10), 50);
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 2, 0, 10), 100);
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 5, 0, 10), 175);
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 7, 0, 10), 195);
}

TEST(ResetTableMath, PointsUseAccountColumn)
{
    const Levels level{0, 0, 0, 0};
    const Levels money{0, 0, 0, 0};
    const Levels point{100, 200, 300, 400};
    const std::vector<RESET_TABLE_INFO> table = {
        Row(1, 10, level, money, point),
    };

    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 3, 0, 1), 300);
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 3, 1, 1), 600);
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 2, 2, 1), 600);
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 1, 3, 1), 400);
}

TEST(ResetTableMath, PointsFallBackPerResetOnMinusOne)
{
    const Levels level{0, 0, 0, 0};
    const Levels money{0, 0, 0, 0};
    const Levels point{-1, 50, -1, 50};
    const std::vector<RESET_TABLE_INFO> table = {
        Row(1, 2, level, money, point),
    };

    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 2, 0, 10), 20);
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 2, 1, 10), 100);
}

TEST(ResetTableMath, PointsFirstMatchingRowWins)
{
    const Levels level{0, 0, 0, 0};
    const Levels money{0, 0, 0, 0};
    const Levels first{10, 10, 10, 10};
    const Levels second{90, 90, 90, 90};
    const std::vector<RESET_TABLE_INFO> table = {
        Row(1, 5, level, money, first),
        Row(2, 4, level, money, second),
    };

    EXPECT_EQ(ResetTableMath::ResolvePoint(table, 3, 0, 1), 30);
}

TEST(ResetTableMath, NegativeResetCountYieldsZeroPoints)
{
    const std::vector<RESET_TABLE_INFO> table;
    EXPECT_EQ(ResetTableMath::ResolvePoint(table, -5, 0, 10), 0);
}
