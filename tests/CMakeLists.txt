cmake_minimum_required(VERSION 3.24)
project(muazzam_classic_unit_tests LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

include(FetchContent)

# GoogleTest is pinned to the v1.14.0 commit for reproducible CI builds.
FetchContent_Declare(
    googletest
    URL https://github.com/google/googletest/archive/f8d7d77c06936315286eb55f8de22cd23c188571.tar.gz
    URL_HASH SHA256=7ff5db23de232a39cbb5c9f5143c355885e30ac596161a6b9fc50c4538bfbf01
    DOWNLOAD_EXTRACT_TIMESTAMP TRUE
)
set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)
set(BUILD_GMOCK OFF CACHE BOOL "" FORCE)
set(INSTALL_GTEST OFF CACHE BOOL "" FORCE)
FetchContent_MakeAvailable(googletest)

enable_testing()

set(MU_UNIT_TEST_INCLUDES
    "${CMAKE_CURRENT_SOURCE_DIR}/../client/src"
    "${CMAKE_CURRENT_SOURCE_DIR}/../server/Source/MuServer/GameServer"
)

function(mu_add_unit_test name source)
    add_executable(${name} ${source})
    target_include_directories(${name} PRIVATE ${MU_UNIT_TEST_INCLUDES})
    target_link_libraries(${name} PRIVATE GTest::gtest_main)
    add_test(NAME ${name} COMMAND ${name})
endfunction()

mu_add_unit_test(experience_rate_test experience_rate_test.cpp)
mu_add_unit_test(reset_table_test reset_table_test.cpp)
mu_add_unit_test(helper_rules_test helper_rules_test.cpp)
mu_add_unit_test(target_plate_test target_plate_test.cpp)
