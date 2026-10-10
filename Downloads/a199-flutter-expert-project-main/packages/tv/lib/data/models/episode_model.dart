// lib/data/models/episode_model.dart

import 'package:ditonton/domain/entities/episode.dart';
import 'package:equatable/equatable.dart';

class EpisodeModel extends Equatable {
  const EpisodeModel({
    required this.id,
    required this.name,
    required this.overview,
    required this.stillPath,
    required this.airDate,
    required this.episodeNumber,
    required this.seasonNumber,
    required this.voteAverage,
    required this.voteCount,
    required this.productionCode,
    required this.runtime,
    required this.showId,
  });

  final int id;
  final String name;
  final String overview;
  final String? stillPath;
  final String? airDate;
  final int episodeNumber;
  final int seasonNumber;
  final double voteAverage;
  final int voteCount;

  // REQUIRED (sesuai error kamu)
  final String? productionCode;
  final int? runtime;
  final int showId;

  factory EpisodeModel.fromJson(Map<String, dynamic> json) => EpisodeModel(
        id: (json['id'] as num?)?.toInt() ?? 0,
        name: (json['name'] as String?) ?? '',
        overview: (json['overview'] as String?) ?? '',
        stillPath: json['still_path'] as String?,
        airDate: json['air_date'] as String?,
        episodeNumber: (json['episode_number'] as num?)?.toInt() ?? 0,
        seasonNumber: (json['season_number'] as num?)?.toInt() ?? 0,
        voteAverage: (json['vote_average'] as num?)?.toDouble() ?? 0.0,
        voteCount: (json['vote_count'] as num?)?.toInt() ?? 0,
        productionCode: json['production_code'] as String?,
        runtime: (json['runtime'] as num?)?.toInt(),
        showId: (json['show_id'] as num?)?.toInt() ?? 0,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'overview': overview,
        'still_path': stillPath,
        'air_date': airDate,
        'episode_number': episodeNumber,
        'season_number': seasonNumber,
        'vote_average': voteAverage,
        'vote_count': voteCount,
        'production_code': productionCode,
        'runtime': runtime,
        'show_id': showId,
      };

  Episode toEntity() {
    return Episode(
      id: id,
      name: name,
      overview: overview,
      stillPath: stillPath,
      airDate: airDate,
      episodeNumber: episodeNumber,
      seasonNumber: seasonNumber,
      voteAverage: voteAverage,
      voteCount: voteCount,
      productionCode: productionCode,
      runtime: runtime,
      showId: showId,
    );
  }

  @override
  List<Object?> get props => [
        id,
        name,
        overview,
        stillPath,
        airDate,
        episodeNumber,
        seasonNumber,
        voteAverage,
        voteCount,
        productionCode,
        runtime,
        showId,
      ];
}
