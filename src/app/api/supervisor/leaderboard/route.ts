export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { options } from "@/app/api/auth/[...nextauth]/options";
import dbConnect from "@/lib/db";
import Tournament from "@/backend/models/Tournament";
import User from "@/backend/models/User";

/**
 * GET /api/supervisor/leaderboard
 * Get tournament winners leaderboard (supervisor only)
 */
export async function GET(req: Request) {
  try {
    const session = await getServerSession(options);
    if (!session?.user?._id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await dbConnect();

    // Check supervisor role
    const user = await User.findById(session.user._id);
    if (user?.role !== "organizador") {
      return NextResponse.json(
        { error: "Se requiere rol de supervisor" },
        { status: 403 },
      );
    }

    // Get URL query params
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");

    const skip = (page - 1) * limit;

    // Get all tournaments with winners and aggregate by winner
    const leaderboard = await Tournament.aggregate([
      {
        $match: {
          winnerId: { $exists: true, $ne: null },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "winnerId",
          foreignField: "_id",
          as: "winnerUser",
        },
      },
      {
        $unwind: {
          path: "$winnerUser",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $group: {
          _id: "$winnerId",
          winnerName: { $first: "$winnerName" },
          winnerEmail: { $first: "$winnerEmail" },
          userName: { $first: "$winnerUser.name" },
          userEmail: { $first: "$winnerUser.email" },
          totalCredits: { $sum: "$winnerCredit" },
          tournamentWins: { $sum: 1 },
          tournaments: {
            $push: {
              name: "$tournamentName",
              credit: "$winnerCredit",
              date: "$startDate",
            },
          },
        },
      },
      {
        $sort: { totalCredits: -1 },
      },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: "count" }],
        },
      },
    ]);

    const data = (leaderboard[0]?.data || []).map(
      (winner: any, index: number) => ({
        position: skip + index + 1,
        customerName: winner.userName || winner.winnerName || "Unknown",
        email: winner.userEmail || winner.winnerEmail || "No email",
        creditsEarned: winner.totalCredits || 0,
        tournamentWins: winner.tournamentWins || 0,
        badgesEarned: 0, // Can be expanded if badge system is used
        tournaments: winner.tournaments || [],
      }),
    );

    const total = leaderboard[0]?.total[0]?.count || 0;

    return NextResponse.json({
      success: true,
      leaderboard: data,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching leaderboard:", error);
    return NextResponse.json(
      { error: "Error al obtener leaderboard" },
      { status: 500 },
    );
  }
}
