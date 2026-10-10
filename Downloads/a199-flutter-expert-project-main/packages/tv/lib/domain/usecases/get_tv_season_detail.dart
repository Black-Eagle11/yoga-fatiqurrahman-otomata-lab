import 'package:dartz/dartz.dart';
import 'package:ditonton/common/failure.dart';
import 'package:ditonton/domain/entities/season_detail.dart';
import 'package:ditonton/domain/repositories/tv_repository.dart';

class GetTvSeasonDetail {
  final TvRepository repository;

  GetTvSeasonDetail(this.repository);

  Future<Either<Failure, SeasonDetail>> execute({
    required int tvId,
    required int seasonNumber,
  }) {
    return repository.getSeasonDetail(
      tvId: tvId,
      seasonNumber: seasonNumber,
    );
  }
}
