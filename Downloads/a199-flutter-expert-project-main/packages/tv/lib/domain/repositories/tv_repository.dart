// lib/domain/repositories/tv_repository.dart

import 'package:dartz/dartz.dart';
import 'package:ditonton/common/failure.dart';

import '../entities/tv.dart';
import '../entities/tv_detail.dart';
import '../entities/season_detail.dart';

abstract class TvRepository {
  // On The Air (Now Playing)
  Future<Either<Failure, List<Tv>>> getNowPlayingTv();

  // Popular
  Future<Either<Failure, List<Tv>>> getPopularTv();

  // Top Rated
  Future<Either<Failure, List<Tv>>> getTopRatedTv();

  // Detail
  Future<Either<Failure, TvDetail>> getTvDetail(int id);

  // Recommendations
  Future<Either<Failure, List<Tv>>> getTvRecommendations(int id);

  // Search
  Future<Either<Failure, List<Tv>>> searchTv(String query);

  // Watchlist
  Future<Either<Failure, String>> saveWatchlistTv(TvDetail tv);
  Future<Either<Failure, String>> removeWatchlistTv(TvDetail tv);
  Future<bool> isAddedToWatchlistTv(int id);
  Future<Either<Failure, List<Tv>>> getWatchlistTv();

  // Optional (Season & Episode detail)
  Future<Either<Failure, SeasonDetail>> getSeasonDetail({
    required int tvId,
    required int seasonNumber,
  });
}
